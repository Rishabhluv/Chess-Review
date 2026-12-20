package engine

import (
	"context"
	"testing"
)

func TestBrilliantRejectsOrdinaryHangingPiece(t *testing.T) {
	beforeFEN := "4r2k/8/8/8/8/8/8/4R2K w - - 0 1"
	afterFEN := "4r2k/8/8/8/8/8/4R3/7K b - - 1 1"

	after := Analysis{
		BestMove: "e8e2",
	}

	brilliant, err := detectBrilliant(
		context.Background(),
		beforeFEN,
		afterFEN,
		"e1e2",
		after,
		0,
		10,
	)
	if err != nil {
		t.Fatalf("detectBrilliant failed: %v", err)
	}

	if brilliant {
		t.Error("an ordinary hanging rook must not be Brilliant")
	}
}

func TestBrilliantRejectsOrdinaryKnightDevelopment(t *testing.T) {
	beforeFEN := "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
	afterFEN := "rnbqkbnr/pppppppp/8/8/8/2N5/PPPPPPPP/R1BQKBNR b KQkq - 1 1"

	after := Analysis{
		BestMove: "e7e5",
	}

	brilliant, err := detectBrilliant(
		context.Background(),
		beforeFEN,
		afterFEN,
		"b1c3",
		after,
		0,
		10,
	)
	if err != nil {
		t.Fatalf("detectBrilliant failed: %v", err)
	}

	if brilliant {
		t.Error("ordinary knight development must not be Brilliant")
	}
}
