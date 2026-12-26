package engine
 
import (
	"context"
	"testing"
	"time"
)
 
func TestStockfishTerminalPositions(t *testing.T) {
	tests := []struct {
		name string
		fen  string
	}{
		{
			name: "Checkmate",
			fen:  "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3",
		},
		{
			name: "Stalemate",
			fen:  "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1",
		},
	}
 
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(
				context.Background(),
				30*time.Second,
			)
			defer cancel()
 
			result, err := AnalyzePosition(ctx, tt.fen, 10)
			if err != nil {
				t.Fatalf("Stockfish analysis failed: %v", err)
			}
 
			t.Logf("BestMove: %q", result.BestMove)
			t.Logf("NoLegalMoves: %v", result.NoLegalMoves)
 
			if result.Centipawns != nil {
				t.Logf("Centipawns: %d", *result.Centipawns)
			}
 
			if result.MateIn != nil {
				t.Logf("MateIn: %d", *result.MateIn)
			}
 
			if !result.NoLegalMoves {
				t.Errorf("Expected NoLegalMoves=true")
			}
		})
	}
}
 