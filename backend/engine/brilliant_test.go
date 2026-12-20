package engine

import "testing"

func TestPieceAtSquare(t *testing.T) {
	fen := "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

	tests := []struct {
		square   string
		expected byte
	}{
		{"e1", 'K'},
		{"d1", 'Q'},
		{"a1", 'R'},
		{"b1", 'N'},
		{"e2", 'P'},
		{"e8", 'k'},
		{"d8", 'q'},
		{"e7", 'p'},
		{"e4", '.'},
	}

	for _, tt := range tests {
		t.Run(tt.square, func(t *testing.T) {
			got, err := pieceAtSquare(fen, tt.square)

			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}

			if got != tt.expected {
				t.Errorf(
					"pieceAtSquare(%s) = %c, expected %c",
					tt.square,
					got,
					tt.expected,
				)
			}
		})
	}
}

func TestPieceValue(t *testing.T) {
	tests := []struct {
		piece    byte
		expected int
	}{
		{'P', 1},
		{'p', 1},
		{'N', 3},
		{'b', 3},
		{'R', 5},
		{'q', 9},
		{'K', 0},
	}

	for _, tt := range tests {
		t.Run(string(tt.piece), func(t *testing.T) {
			got := pieceValue(tt.piece)

			if got != tt.expected {
				t.Errorf(
					"pieceValue(%c) = %d, expected %d",
					tt.piece,
					got,
					tt.expected,
				)
			}
		})
	}
}

func TestBrilliantRejectsLargeMoveLoss(t *testing.T) {
	brilliant, err := detectBrilliant(
		nil,
		"invalid",
		"invalid",
		"e2e4",
		Analysis{},
		100,
		10,
	)

	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if brilliant {
		t.Error("move with large centipawn loss must not be Brilliant")
	}
}

func TestOrdinaryKnightDevelopmentIsNotBrilliant(t *testing.T) {
	beforeFEN := "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

	afterFEN := "rnbqkbnr/pppppppp/8/8/8/2N5/PPPPPPPP/R1BQKBNR b KQkq - 1 1"

	after := Analysis{
		BestMove: "e7e5",
	}

	brilliant, err := detectBrilliant(
		nil,
		beforeFEN,
		afterFEN,
		"b1c3",
		after,
		0,
		10,
	)

	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	if brilliant {
		t.Error("ordinary knight development must not be Brilliant")
	}
}

func TestCalculateMaterialBalance(t *testing.T) {
	tests := []struct {
		name     string
		fen      string
		expected int
	}{
		{
			name:     "Equal material",
			fen:      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
			expected: 0,
		},
		{
			name:     "White ahead by a queen",
			fen:      "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
			expected: 9,
		},
		{
			name:     "Black ahead by a rook",
			fen:      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w KQkq - 0 1",
			expected: -5,
		},
		{
			name:     "White ahead by a knight",
			fen:      "r1bqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
			expected: 3,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := calculateMaterialBalance(tt.fen)

			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}

			if got != tt.expected {
				t.Errorf(
					"calculateMaterialBalance() = %d, expected %d",
					got,
					tt.expected,
				)
			}
		})
	}
}

func TestCalculateMaterialChange(t *testing.T) {
	tests := []struct {
		name          string
		beforeFEN     string
		afterFEN      string
		expectedWhite int
		expectedBlack int
	}{
		{
			name:          "White loses a queen",
			beforeFEN:     "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
			afterFEN:      "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR b KQkq - 0 1",
			expectedWhite: 9,
			expectedBlack: 0,
		},
		{
			name:          "Black loses a rook",
			beforeFEN:     "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
			afterFEN:      "1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1",
			expectedWhite: 0,
			expectedBlack: 5,
		},
		{
			name:          "White loses queen and Black loses rook",
			beforeFEN:     "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
			afterFEN:      "1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR b KQkq - 0 1",
			expectedWhite: 9,
			expectedBlack: 5,
		},
		{
			name:          "No material lost",
			beforeFEN:     "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
			afterFEN:      "rnbqkbnr/pppppppp/8/8/8/2N5/PPPPPPPP/R1BQKBNR b KQkq - 1 1",
			expectedWhite: 0,
			expectedBlack: 0,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			whiteLost, blackLost, err := calculateMaterialChange(
				tt.beforeFEN,
				tt.afterFEN,
			)

			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}

			if whiteLost != tt.expectedWhite {
				t.Errorf("whiteLost = %d, expected %d", whiteLost, tt.expectedWhite)
			}

			if blackLost != tt.expectedBlack {
				t.Errorf("blackLost = %d, expected %d", blackLost, tt.expectedBlack)
			}
		})
	}
}
