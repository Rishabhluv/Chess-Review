package engine
 
import "testing"
 
func TestParsePGN(t *testing.T) {
	pgn := `
[Event "Test Game"]
[White "Player1"]
[Black "Player2"]
[Result "*"]
 
1. e4 e5 2. Nf3 Nc6 *
`
 
	result, err := ParsePGN(pgn)
	if err != nil {
		t.Fatalf("Failed to parse PGN: %v", err)
	}
 
	// Four moves should produce five positions.
	if result.MoveCount != 4 {
		t.Errorf("Expected 4 moves, got %d", result.MoveCount)
	}
 
	if len(result.Positions) != 5 {
		t.Errorf("Expected 5 positions, got %d", len(result.Positions))
	}
 
	// Check the final chess position.
	expectedFEN := "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3"
 
	actualFEN := result.Positions[len(result.Positions)-1]
 
	if actualFEN != expectedFEN {
		t.Errorf("Final FEN mismatch.\nExpected: %s\nGot:      %s", expectedFEN, actualFEN)
	}
 
	// Check the actual moves extracted from PGN.
	expectedMoves := []string{
		"e2e4",
		"e7e5",
		"g1f3",
		"b8c6",
	}
 
	if len(result.PlayedMoves) != len(expectedMoves) {
		t.Fatalf("Expected %d moves, got %d",
			len(expectedMoves), len(result.PlayedMoves))
	}
 
	for i, expected := range expectedMoves {
		if result.PlayedMoves[i] != expected {
			t.Errorf("Move %d: expected %s, got %s",
				i+1, expected, result.PlayedMoves[i])
		}
	}
 
	t.Logf("Actual moves: %v", result.PlayedMoves)
 
}