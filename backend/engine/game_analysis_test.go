package engine

import (
	"context"
	"strings"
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

func TestGetWhiteScore(t *testing.T) {
	whiteScore := 100
	blackScore := -100

	tests := []struct {
		name     string
		fen      string
		analysis Analysis
		expected int
	}{
		{
			name:     "White to move",
			fen:      "board w KQkq - 0 1",
			analysis: Analysis{Centipawns: &whiteScore},
			expected: 100,
		},
		{
			name:     "Black to move",
			fen:      "board b KQkq - 0 1",
			analysis: Analysis{Centipawns: &blackScore},
			expected: 100,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := getWhiteScore(tt.fen, tt.analysis)

			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}

			if got != tt.expected {
				t.Errorf("got %d, want %d", got, tt.expected)
			}
		})
	}
}

func TestCalculateCentipawnLoss(t *testing.T) {
	tests := []struct {
		name            string
		bestMoveScore   int
		playedMoveScore int
		mover           string
		expected        int
	}{
		{"White loses 70 cp", 150, 80, "w", 70},
		{"White improves", 80, 150, "w", 0},
		{"Black loses 40 cp", 80, 120, "b", 40},
		{"Black improves", 120, 80, "b", 0},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := calculateCentipawnLoss(
				tt.bestMoveScore,
				tt.playedMoveScore,
				tt.mover,
			)

			if got != tt.expected {
				t.Errorf("got %d, want %d", got, tt.expected)
			}
		})
	}
}

func TestClassifyMove(t *testing.T) {
	tests := []struct {
		loss     int
		expected string
	}{
		{0, "Best"},
		{10, "Best"},
		{20, "Excellent"},
		{45, "Good"},
		{80, "Inaccuracy"},
		{150, "Mistake"},
		{250, "Blunder"},
	}

	for _, tt := range tests {
		got := classifyMove(tt.loss)

		if got != tt.expected {
			t.Errorf(
				"classifyMove(%d) = %s, want %s",
				tt.loss,
				got,
				tt.expected,
			)
		}
	}
}

func TestApplyUCIMove(t *testing.T) {
	startingFEN := "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

	newFEN, err := applyUCIMove(startingFEN, "e2e4")
	if err != nil {
		t.Fatalf("Failed to apply UCI move: %v", err)
	}

	t.Logf("FEN after e2e4: %s", newFEN)

	fields := strings.Fields(newFEN)

	if len(fields) < 2 || fields[1] != "b" {
		t.Errorf("Expected Black to move after e2e4")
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
	results, err := AnalyzeMoves(ctx, parsed, 5)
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
