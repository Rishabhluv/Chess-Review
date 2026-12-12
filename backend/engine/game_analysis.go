package engine

import (
	"context"
	"fmt"
	"github.com/corentings/chess/v2"
	"strings"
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

	for i, move := range parsed.PlayedMoves {
		// 1. Analyse the original position.
		before, err := AnalyzePosition(ctx, parsed.Positions[i], depth)
		if err != nil {
			return nil, fmt.Errorf("failed to analyse position before move %d: %w", i+1, err)
		}

		// 2. Apply Stockfish's recommended move.
		bestMoveFEN, err := applyUCIMove(
			parsed.Positions[i],
			before.BestMove,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to apply best move for move %d: %w", i+1, err)
		}

		// 3. Analyse the position after Stockfish's recommended move.
		bestMoveAfter, err := AnalyzePosition(ctx, bestMoveFEN, depth)
		if err != nil {
			return nil, fmt.Errorf("failed to analyse best move for move %d: %w", i+1, err)
		}

		// Keep the rest of your existing code below.

		after, err := AnalyzePosition(ctx, parsed.Positions[i+1], depth)
		if err != nil {
			return nil, fmt.Errorf("failed to analyse position after move %d: %w", i+1, err)
		}

		// Get White's evaluation after the player's actual move.
		afterScore, err := getWhiteScore(parsed.Positions[i+1], after)
		if err != nil {
			return nil, err
		}

		// Get White's evaluation after Stockfish's recommended move.
		bestMoveAfterScore, err := getWhiteScore(bestMoveFEN, bestMoveAfter)
		if err != nil {
			return nil, err
		}

		fields := strings.Fields(parsed.Positions[i])

		centipawnLoss := calculateCentipawnLoss(
			bestMoveAfterScore,
			afterScore,
			fields[1],
		)

		results = append(results, MoveAnalysis{
			MoveNumber:     i + 1,
			PlayedMove:     move,
			BestMove:       before.BestMove,
			Before:         before,
			After:          after,
			BestMoveAfter:  bestMoveAfter,
			CentipawnLoss:  centipawnLoss,
			Classification: classifyMove(centipawnLoss),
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
		// Analyse the current board position using Stockfish.
		analysis, err := AnalyzePosition(ctx, fen, depth)
		if err != nil {
			return nil, fmt.Errorf("failed to analyse position %d: %w", i, err)
		}

		result := PositionAnalysis{
			MoveNumber: i,
			FEN:        fen,
			Analysis:   analysis,
		}

		results = append(results, result)
	}

	return results, nil
}

func getWhiteScore(fen string, analysis Analysis) (int, error) {
	fields := strings.Fields(fen)

	if len(fields) < 2 {
		return 0, fmt.Errorf("invalid FEN")
	}

	if fields[1] != "w" && fields[1] != "b" {
		return 0, fmt.Errorf("invalid active color in FEN")
	}

	if analysis.Centipawns == nil {
		return 0, fmt.Errorf("position has no centipawn evaluation")
	}

	score := *analysis.Centipawns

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
	// Load the current position from FEN.
	fenOption, err := chess.FEN(fen)
	if err != nil {
		return "", fmt.Errorf("invalid FEN: %w", err)
	}

	game := chess.NewGame(fenOption)
	position := game.Position()

	// Convert Stockfish's UCI move into a legal chess move.
	move, err := chess.UCINotation{}.Decode(position, uciMove)
	if err != nil {
		return "", fmt.Errorf("invalid UCI move %s: %w", uciMove, err)
	}

	// Apply the move and return the resulting FEN.
	nextPosition := position.Update(move)

	return nextPosition.String(), nil
}
