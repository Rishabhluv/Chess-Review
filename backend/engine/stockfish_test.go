
package engine

import (
	"context"
	"testing"
	"time"
)

func TestAnalyzeStartingPosition(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	fen := "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

	result, err := AnalyzePosition(ctx, fen, 10)
	if err != nil {
		t.Fatalf("Stockfish analysis failed: %v", err)
	}

	t.Logf("Best move: %s", result.BestMove)
	t.Logf("Depth: %d", result.Depth)

	if result.Centipawns != nil {
		t.Logf("Evaluation: %.2f pawns", float64(*result.Centipawns)/100)
	}

	if result.MateIn != nil {
		t.Logf("Mate in: %d", *result.MateIn)
	}

	if result.BestMove == "" {
		t.Fatal("Expected Stockfish to return a best move")
	}
}
