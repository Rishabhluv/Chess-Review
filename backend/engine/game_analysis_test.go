package engine
 
import (
	"context"
	"testing"
	"time"
)
 
func TestAnalyzeGame(t *testing.T) {
	pgn := `
[Event "Test Game"]
[White "Player1"]
[Black "Player2"]
[Result "*"]
 
1. e4 e5 2. Nf3 Nc6 *
`
 
	// Step 1: Parse the PGN.
	parsed, err := ParsePGN(pgn)
	if err != nil {
		t.Fatalf("Failed to parse PGN: %v", err)
	}
 
	// Step 2: Set a timeout for engine analysis.
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
 
	// Step 3: Analyse all positions at depth 5.
	results, err := AnalyzeGame(ctx, parsed, 5)
	if err != nil {
		t.Fatalf("Failed to analyse game: %v", err)
	}
 
	// Step 4: Verify the number of results.
	if len(results) != 5 {
		t.Fatalf("Expected 5 analysis results, got %d", len(results))
	}
 
	// Step 5: Print each result.
	for i, result := range results {
		t.Logf("Position %d", i)
		t.Logf("FEN: %s", result.FEN)
		t.Logf("Best move: %s", result.Analysis.BestMove)
		t.Logf("Depth: %d", result.Analysis.Depth)
	}
}
 
func TestAnalyzeMoves(t *testing.T) {
	pgn := `
[Event "Test Game"]
[White "Player1"]
[Black "Player2"]
[Result "*"]
 
1. e4 e5 2. Nf3 Nc6 *
`
 
	// Step 1: Parse the PGN.
	parsed, err := ParsePGN(pgn)
	if err != nil {
		t.Fatalf("Failed to parse PGN: %v", err)
	}
 
	// Step 2: Set a timeout.
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
 
	// Step 3: Analyse every played move.
	results, err := AnalyzeMoves(ctx, parsed, 5, nil)
	if err != nil {
		t.Fatalf("Failed to analyse moves: %v", err)
	}
 
	// Step 4: Verify the number of results.
	if len(results) != len(parsed.PlayedMoves) {
		t.Fatalf(
			"Expected %d move analyses, got %d",
			len(parsed.PlayedMoves),
			len(results),
		)
	}
 
	// Step 5: Print the analysis of every move.
	for _, result := range results {
		t.Logf(
			"Move %d | Played: %s | Best: %s | CPL: %d | Classification: %s",
			result.MoveNumber,
			result.PlayedMove,
			result.BestMove,
			result.CentipawnLoss,
			result.Classification,
		)
	}
}