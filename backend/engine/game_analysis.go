package engine

import (
	"context"
	"fmt"
	"strings"

	"github.com/corentings/chess/v2"
)

type PositionAnalysis struct {
	MoveNumber int
	FEN        string
	Analysis   Analysis
}

type MoveAnalysis struct {
	MoveNumber     int
	PlayedMove     string
	BestMove       string
	Before         Analysis
	After          Analysis
	BestMoveAfter  Analysis
	CentipawnLoss  int
	Classification string
}

func AnalyzeMoves(ctx context.Context, parsed ParsedGame, depth int) ([]MoveAnalysis, error) {
	if len(parsed.Positions) != len(parsed.PlayedMoves)+1 {
		return nil, fmt.Errorf("positions and moves count do not match")
	}

	results := make([]MoveAnalysis, 0, len(parsed.PlayedMoves))

	for i, playedMoveUCI := range parsed.PlayedMoves {
		beforeFEN := parsed.Positions[i]
		afterFEN := parsed.Positions[i+1]

		// 1. Analyse the original position.
		before, err := AnalyzePosition(ctx, beforeFEN, depth)
		if err != nil {
			return nil, fmt.Errorf(
				"failed to analyse position before move %d: %w",
				i+1,
				err,
			)
		}

		// 2. Convert the player's actual move from UCI to SAN.
		playedMoveSAN, err := convertUCIMoveToSAN(beforeFEN, playedMoveUCI)
		if err != nil {
			return nil, fmt.Errorf(
				"failed to convert played move for move %d: %w",
				i+1,
				err,
			)
		}

		// 3. Convert Stockfish's recommended move from UCI to SAN.
		bestMoveSAN, err := convertUCIMoveToSAN(beforeFEN, before.BestMove)
		if err != nil {
			return nil, fmt.Errorf(
				"failed to convert best move for move %d: %w",
				i+1,
				err,
			)
		}

		// 4. Apply Stockfish's recommended move.
		bestMoveFEN, err := applyUCIMove(beforeFEN, before.BestMove)
		if err != nil {
			return nil, fmt.Errorf(
				"failed to apply best move for move %d: %w",
				i+1,
				err,
			)
		}

		// 5. Analyse the position after the recommended move.
		bestMoveAfter, err := AnalyzePosition(ctx, bestMoveFEN, depth)
		if err != nil {
			return nil, fmt.Errorf(
				"failed to analyse best move for move %d: %w",
				i+1,
				err,
			)
		}

		// 6. Analyse the position after the player's actual move.
		after, err := AnalyzePosition(ctx, afterFEN, depth)
		if err != nil {
			return nil, fmt.Errorf(
				"failed to analyse position after move %d: %w",
				i+1,
				err,
			)
		}

		// 7. Get White's evaluation after the actual move.
		afterScore, err := getWhiteScore(afterFEN, after)
		if err != nil {
			return nil, fmt.Errorf(
				"failed to get evaluation after move %d: %w",
				i+1,
				err,
			)
		}

		// 8. Get White's evaluation after Stockfish's recommended move.
		bestMoveAfterScore, err := getWhiteScore(bestMoveFEN, bestMoveAfter)
		if err != nil {
			return nil, fmt.Errorf(
				"failed to get best-move evaluation for move %d: %w",
				i+1,
				err,
			)
		}

		fields := strings.Fields(beforeFEN)
		if len(fields) < 2 {
			return nil, fmt.Errorf("invalid FEN before move %d", i+1)
		}

		// 9. Calculate centipawn loss from the mover's perspective.
		centipawnLoss := calculateCentipawnLoss(
			bestMoveAfterScore,
			afterScore,
			fields[1],
		)

		brilliant, err := detectBrilliant(
	ctx,
	beforeFEN,
	afterFEN,
	playedMoveUCI,
	after,
	centipawnLoss,
	depth,
)
if err != nil {
	return nil, fmt.Errorf(
		"failed to check brilliant move %d: %w",
		i+1,
		err,
	)
}

classification := classifyMove(centipawnLoss)

if brilliant {
	classification = "Brilliant"
}

		results = append(results, MoveAnalysis{
			MoveNumber:     i + 1,
			PlayedMove:     playedMoveSAN,
			BestMove:       bestMoveSAN,
			Before:         before,
			After:          after,
			BestMoveAfter:  bestMoveAfter,
			CentipawnLoss:  centipawnLoss,
			Classification: classification,
		})
	}

	return results, nil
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

// convertUCIMoveToSAN converts a UCI move such as e2e4 into SAN such as e4.
// The FEN must represent the position before the move is played.
func convertUCIMoveToSAN(fen string, uciMove string) (string, error) {
	fenOption, err := chess.FEN(fen)
	if err != nil {
		return "", fmt.Errorf("invalid FEN: %w", err)
	}

	game := chess.NewGame(fenOption)
	position := game.Position()

	move, err := chess.UCINotation{}.Decode(position, uciMove)
	if err != nil {
		return "", fmt.Errorf("invalid UCI move %s: %w", uciMove, err)
	}

	sanMove := chess.AlgebraicNotation{}.Encode(position, move)

	return sanMove, nil
}

const mateScoreBase = 1_000_000

func getWhiteScore(fen string, analysis Analysis) (int, error) {
	fields := strings.Fields(fen)

	if len(fields) < 2 {
		return 0, fmt.Errorf("invalid FEN")
	}

	if fields[1] != "w" && fields[1] != "b" {
		return 0, fmt.Errorf("invalid active color in FEN")
	}

	var score int

	if analysis.NoLegalMoves {
		// Checkmate: the side to move has lost.
		if analysis.MateIn != nil && *analysis.MateIn == 0 {
			score = -mateScoreBase

		// Stalemate: the game is drawn.
		} else if analysis.Centipawns != nil && *analysis.Centipawns == 0 {
			score = 0
		} else {
			return 0, fmt.Errorf(
				"unexpected evaluation for terminal position",
			)
		}
	} else if analysis.Centipawns != nil {
		score = *analysis.Centipawns

	} else if analysis.MateIn != nil {
		mate := *analysis.MateIn

		distance := mate
		if distance < 0 {
			distance = -distance
		}

		score = mateScoreBase - distance

		if mate < 0 {
			score = -score
		}
	} else {
		return 0, fmt.Errorf(
			"position has neither centipawn nor mate evaluation",
		)
	}

	// Convert Stockfish's side-to-move score to White's perspective.
	if fields[1] == "b" {
		score = -score
	}

	return score, nil
}

func calculateCentipawnLoss(bestMoveScore, playedMoveScore int, mover string) int {
	loss := bestMoveScore - playedMoveScore

	if mover == "b" {
		loss = -loss
	}

	if loss < 0 {
		return 0
	}

	return loss
}

func classifyMove(centipawnLoss int) string {
	switch {
	case centipawnLoss <= 10:
		return "Best"
	case centipawnLoss <= 30:
		return "Excellent"
	case centipawnLoss <= 60:
		return "Good"
	case centipawnLoss <= 100:
		return "Inaccuracy"
	case centipawnLoss <= 200:
		return "Mistake"
	default:
		return "Blunder"
	}
}

func applyUCIMove(fen string, uciMove string) (string, error) {
	fenOption, err := chess.FEN(fen)
	if err != nil {
		return "", fmt.Errorf("invalid FEN: %w", err)
	}

	game := chess.NewGame(fenOption)
	position := game.Position()

	move, err := chess.UCINotation{}.Decode(position, uciMove)
	if err != nil {
		return "", fmt.Errorf("invalid UCI move %s: %w", uciMove, err)
	}

	nextPosition := position.Update(move)

	return nextPosition.String(), nil
}
