package engine
 
import (
	"context"
	"fmt"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
 
	"github.com/corentings/chess/v2"
)
 
type PositionAnalysis struct {
	MoveNumber int
	FEN        string
	Analysis   Analysis
}
 
type MoveAnalysis struct {
	MoveNumber         int
	Color              string
	PlayedMove         string
	BestMove           string
	Before             Analysis
	After              Analysis
	BestMoveAfter      Analysis
	CentipawnLoss      int
	ExpectedPointsLost float64
	Classification     string
}
 
const maxEngines = 8
 
// AnalyzeMoves evaluates every position once and classifies each move by
// comparing the positions before and after it. If onProgress is not nil it is
// called, never concurrently, each time another position is finished.
func AnalyzeMoves(
	ctx context.Context,
	parsed ParsedGame,
	depth int,
	onProgress func(done, total int),
) ([]MoveAnalysis, error) {
	if len(parsed.Positions) != len(parsed.PlayedMoves)+1 {
		return nil, fmt.Errorf("positions and moves count do not match")
	}
 
	evaluations, err := evaluatePositions(ctx, parsed, depth, onProgress)
	if err != nil {
		return nil, err
	}
 
	bookMoves, err := countBookMoves(parsed.Positions)
	if err != nil {
		return nil, fmt.Errorf("failed to load opening book: %w", err)
	}
 
	results := make([]MoveAnalysis, 0, len(parsed.PlayedMoves))
 
	var previous *chess.Move
	previousChance := 0.5
	previousLoss := 0.0
 
	for i, playedUCI := range parsed.PlayedMoves {
		position, err := positionFromFEN(parsed.Positions[i])
		if err != nil {
			return nil, fmt.Errorf("move %d: %w", i+1, err)
		}
 
		played, err := chess.UCINotation{}.Decode(position, playedUCI)
		if err != nil {
			return nil, fmt.Errorf("invalid move %d (%s): %w", i+1, playedUCI, err)
		}
 
		before := evaluations[i]
		after := evaluations[i+1].Best
 
		best, err := chess.UCINotation{}.Decode(position, before.Best.BestMove)
		if err != nil {
			return nil, fmt.Errorf(
				"invalid best move for move %d (%s): %w",
				i+1, before.Best.BestMove, err,
			)
		}
 
		chance := winChance(before.Best)
		isBest := playedUCI == before.Best.BestMove
		bestMoveAfter := after
		loss := 0.0
		centipawnLoss := 0
 
		if !isBest {
			bestMoveAfter = afterMove(before.Best)
			loss = max(0, chance-(1-winChance(after)))
			centipawnLoss = max(0, score(before.Best)+score(after))
		}
 
		facts := moveFacts{
			position:       position,
			played:         played,
			previous:       previous,
			isBook:         i < bookMoves,
			isBest:         isBest,
			after:          chance - loss,
			loss:           loss,
			beforeOpponent: 1 - previousChance,
			opponentLoss:   previousLoss,
		}
 
		if before.Second != nil {
			alternative := chance
			if isBest {
				alternative = winChance(*before.Second)
			}
			facts.alternative = &alternative
		}
 
		results = append(results, MoveAnalysis{
			MoveNumber:         i + 1,
			Color:              position.Turn().String(),
			PlayedMove:         chess.AlgebraicNotation{}.Encode(position, played),
			BestMove:           chess.AlgebraicNotation{}.Encode(position, best),
			Before:             before.Best,
			After:              after,
			BestMoveAfter:      bestMoveAfter,
			CentipawnLoss:      centipawnLoss,
			ExpectedPointsLost: loss,
			Classification:     classifyMove(facts),
		})
 
		previous, previousChance, previousLoss = played, chance, loss
	}
 
	return results, nil
}
 
// evaluatePositions evaluates every position of the game, sharing the work
// between several engine processes.
func evaluatePositions(
	ctx context.Context,
	parsed ParsedGame,
	depth int,
	onProgress func(done, total int),
) ([]PositionEvaluation, error) {
	ctx, cancel := context.WithCancelCause(ctx)
	defer cancel(nil)
 
	evaluations := make([]PositionEvaluation, len(parsed.Positions))
	workers := min(max(runtime.NumCPU()/2, 1), maxEngines, len(parsed.Positions))
 
	var next atomic.Int64
	var group sync.WaitGroup
	var progress sync.Mutex
	done := 0
 
	for range workers {
		group.Go(func() {
			engine, err := NewEngine(ctx)
			if err != nil {
				cancel(err)
				return
			}
			defer engine.Close()
 
			for ctx.Err() == nil {
				i := int(next.Add(1)) - 1
				if i >= len(evaluations) {
					return
				}
 
				evaluations[i], err = engine.Evaluate(
					parsed.Positions[0], parsed.PlayedMoves[:i], depth,
				)
				if err != nil {
					cancel(fmt.Errorf("failed to analyse position %d: %w", i, err))
					return
				}
 
				if onProgress != nil {
					progress.Lock()
					done++
					onProgress(done, len(evaluations))
					progress.Unlock()
				}
			}
		})
	}
 
	group.Wait()
 
	if ctx.Err() != nil {
		return nil, context.Cause(ctx)
	}
 
	// The engine scores a final position as if play continued.
	last := len(evaluations) - 1
	if !evaluations[last].Best.NoLegalMoves && isDrawnByRule(parsed.Positions) {
		draw := 0
		evaluations[last].Best.Centipawns = &draw
		evaluations[last].Best.MateIn = nil
		evaluations[last].Best.Line = nil
	}
 
	return evaluations, nil
}
 
// isDrawnByRule reports whether the final position is a draw by threefold
// repetition or the fifty-move rule.
func isDrawnByRule(positions []string) bool {
	last := positions[len(positions)-1]
 
	repetitions := 0
	for _, fen := range positions {
		if positionKey(fen) == positionKey(last) {
			repetitions++
		}
	}
 
	fields := strings.Fields(last)
	if len(fields) < 5 {
		return repetitions >= 3
	}
 
	halfMoves, err := strconv.Atoi(fields[4])
 
	return repetitions >= 3 || (err == nil && halfMoves >= 100)
}
 
// afterMove converts the evaluation of a position into the evaluation once
// its best move has been played, from the opponent's perspective.
func afterMove(analysis Analysis) Analysis {
	result := Analysis{Depth: analysis.Depth}
 
	if analysis.Centipawns != nil {
		centipawns := -*analysis.Centipawns
		result.Centipawns = &centipawns
	}
 
	if analysis.MateIn != nil {
		mate := -*analysis.MateIn
		if mate < 0 {
			mate++ // the winning side has used one of its moves
		}
		result.MateIn = &mate
		result.NoLegalMoves = mate == 0
	}
 
	return result
}
 
const mateScore = 10_000
 
// score returns an evaluation in centipawns for the side to move, with
// mates capped so that they stay comparable to ordinary scores.
func score(analysis Analysis) int {
	if analysis.MateIn != nil {
		if *analysis.MateIn > 0 {
			return mateScore
		}
 
		return -mateScore
	}
 
	if analysis.Centipawns == nil {
		return 0
	}
 
	return max(-mateScore, min(mateScore, *analysis.Centipawns))
}
 
func positionFromFEN(fen string) (*chess.Position, error) {
	option, err := chess.FEN(fen)
	if err != nil {
		return nil, fmt.Errorf("invalid FEN: %w", err)
	}
 
	return chess.NewGame(option).Position(), nil
}
 
func AnalyzeGame(ctx context.Context, parsed ParsedGame, depth int) ([]PositionAnalysis, error) {
	if len(parsed.Positions) == 0 {
		return nil, fmt.Errorf("no positions available to analyse")
	}
 
	results := make([]PositionAnalysis, 0, len(parsed.Positions))
 
	for i, fen := range parsed.Positions {
		analysis, err := AnalyzePosition(ctx, fen, depth)
		if err != nil {
			return nil, fmt.Errorf(
				"failed to analyse position %d: %w",
				i,
				err,
			)
		}
 
		results = append(results, PositionAnalysis{
			MoveNumber: i,
			FEN:        fen,
			Analysis:   analysis,
		})
	}
 
	return results, nil
}
 