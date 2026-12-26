package engine
 
import (
	"context"
	"testing"
	"time"
 
	"github.com/corentings/chess/v2"
)
 
func mustMove(t *testing.T, fen, uci string) (*chess.Position, *chess.Move) {
	t.Helper()
 
	position, err := positionFromFEN(fen)
	if err != nil {
		t.Fatal(err)
	}
 
	move, err := chess.UCINotation{}.Decode(position, uci)
	if err != nil {
		t.Fatal(err)
	}
 
	return position, move
}
 
func classifyGame(t *testing.T, pgn string) []MoveAnalysis {
	t.Helper()
 
	parsed, err := ParsePGN(pgn)
	if err != nil {
		t.Fatal(err)
	}
 
	ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
 
	moves, err := AnalyzeMoves(ctx, parsed, 14, nil)
	if err != nil {
		t.Fatal(err)
	}
 
	return moves
}
 
func TestClassifyLoss(t *testing.T) {
	tests := []struct {
		loss     float64
		expected string
	}{
		{0, Excellent},
		{0.02, Excellent},
		{0.04, Good},
		{0.08, Inaccuracy},
		{0.15, Mistake},
		{0.30, Blunder},
	}
 
	for _, tt := range tests {
		if got := classifyLoss(tt.loss); got != tt.expected {
			t.Errorf("classifyLoss(%v) = %s, want %s", tt.loss, got, tt.expected)
		}
	}
}
 
func TestIsSacrifice(t *testing.T) {
	tests := []struct {
		name     string
		fen      string
		move     string
		expected bool
	}{
		{
			"bishop given up for a pawn",
			"r1bq1rk1/pppn1ppp/4pn2/8/1b1P4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 1",
			"d3h7", true,
		},
		{
			"queen left en prise in Legal's trap",
			"rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5",
			"f3e5", true,
		},
		{"even rook trade", "4r1k1/3r1ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1", "e1e8", false},
		{
			"bishop traded for a knight",
			"rnbqkb1r/ppp1pppp/5n2/3p2B1/3P4/8/PPP1PPPP/RN1QKBNR w KQkq - 0 1",
			"g5f6", false,
		},
		{"quiet development", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "b1c3", false},
	}
 
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			position, move := mustMove(t, tt.fen, tt.move)
 
			if got := isSacrifice(position, move); got != tt.expected {
				t.Errorf("isSacrifice(%s) = %v, want %v", tt.move, got, tt.expected)
			}
		})
	}
}
 
func TestClassifyMissNeedsAnOpponentError(t *testing.T) {
	position, played := mustMove(t, "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1", "e2e4")
	alternative := 0.8
 
	facts := moveFacts{
		position:       position,
		played:         played,
		after:          0.5,
		loss:           0.3,
		alternative:    &alternative,
		beforeOpponent: 0.5,
		opponentLoss:   0.3,
	}
 
	if got := classifyMove(facts); got != Miss {
		t.Errorf("after an opponent error: got %s, want %s", got, Miss)
	}
 
	facts.beforeOpponent = 0.8
	facts.opponentLoss = 0
 
	if got := classifyMove(facts); got != Blunder {
		t.Errorf("without an opponent error: got %s, want %s", got, Blunder)
	}
}
 
func TestCountBookMoves(t *testing.T) {
	parsed, err := ParsePGN("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ke2 *")
	if err != nil {
		t.Fatal(err)
	}
 
	got, err := countBookMoves(parsed.Positions)
	if err != nil {
		t.Fatal(err)
	}
 
	if got != 6 {
		t.Errorf("countBookMoves() = %d, want 6", got)
	}
}
 
func TestFindOpening(t *testing.T) {
	tests := []struct {
		name     string
		pgn      string
		expected string
	}{
		{"named line", "1. e4 e5 2. Nf3 d6 *", "Philidor Defense"},
		{"keeps the name after leaving theory", "1. e4 e5 2. Nf3 d6 3. a4 h5 4. a5 h4 *", "Philidor Defense"},
		{"transposition", "1. Nf3 d6 2. e4 e5 *", "Philidor Defense"},
	}
 
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			parsed, err := ParsePGN(tt.pgn)
			if err != nil {
				t.Fatal(err)
			}
 
			opening, err := FindOpening(parsed.Positions)
			if err != nil {
				t.Fatal(err)
			}
 
			if opening == nil || opening.Name != tt.expected {
				t.Errorf("FindOpening() = %v, want %s", opening, tt.expected)
			}
		})
	}
}
 
// Morphy's Opera Game contains famous sacrifices and ends in checkmate.
func TestOperaGame(t *testing.T) {
	moves := classifyGame(t, `1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5
6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8
13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`)
 
	for _, move := range moves {
		t.Logf("%2d %s %-6s %-10s lost %.3f best %s", (move.MoveNumber+1)/2,
			move.Color, move.PlayedMove, move.Classification,
			move.ExpectedPointsLost, move.BestMove)
	}
 
	if got := moves[0].Classification; got != Book {
		t.Errorf("1. e4 = %s, want %s", got, Book)
	}
 
	if got := moves[len(moves)-1].ExpectedPointsLost; got != 0 {
		t.Errorf("checkmate lost %v expected points, want 0", got)
	}
 
	stats := CalculateGameStatistics(moves)
	t.Logf("accuracy: white %.1f, black %.1f", stats.White.Accuracy, stats.Black.Accuracy)
 
	if stats.White.Accuracy <= stats.Black.Accuracy {
		t.Errorf("White played better but scored %v against %v",
			stats.White.Accuracy, stats.Black.Accuracy)
	}
}
 