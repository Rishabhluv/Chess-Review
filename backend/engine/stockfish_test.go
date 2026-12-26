package engine
 
import (
	"context"
	"strings"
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
 
func TestParseInfoKeepsTheStartOfTheLine(t *testing.T) {
	info := "info depth 14 multipv 1 score cp 31 nodes 9 pv e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7"
 
	line, _, ok := parseInfo(strings.Fields(info))
	if !ok {
		t.Fatal("expected the line to be read")
	}
 
	if got, want := strings.Join(line.Line, " "), "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6"; got != want {
		t.Errorf("Line = %q, want %q", got, want)
	}
}