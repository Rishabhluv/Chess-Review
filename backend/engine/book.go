package engine
 
import (
	"slices"
	"strings"
	"sync"
 
	"github.com/corentings/chess/v2"
	"github.com/corentings/chess/v2/opening"
)
 
// Opening is a named chess opening.
type Opening struct {
	ECO  string `json:"eco"`
	Name string `json:"name"`
}
 
// bookPositions returns every position that occurs in a named opening line,
// with the opening's name where a line ends and an empty Opening elsewhere.
// Matching positions rather than move orders also recognises transpositions.
var bookPositions = sync.OnceValues(func() (map[string]Opening, error) {
	book, err := opening.DefaultBook()
	if err != nil {
		return nil, err
	}
 
	positions := make(map[string]Opening)
 
	for _, line := range book.Possible(nil) {
		position := chess.StartingPosition()
 
		// The library's PGN field holds space-separated UCI moves.
		for _, uciMove := range strings.Fields(line.PGN()) {
			move, err := chess.UCINotation{}.Decode(position, uciMove)
			if err != nil {
				return nil, err
			}
 
			position = position.Update(move)
 
			key := positionKey(position.String())
			if _, exists := positions[key]; !exists {
				positions[key] = Opening{}
			}
		}
 
		positions[positionKey(position.String())] = Opening{
			ECO:  line.Code(),
			Name: line.Title(),
		}
	}
 
	return positions, nil
})
 
// countBookMoves returns how many moves from the start of the game stay
// inside known opening theory.
func countBookMoves(positions []string) (int, error) {
	start := chess.StartingPosition().String()
	if len(positions) == 0 || positionKey(positions[0]) != positionKey(start) {
		return 0, nil
	}
 
	book, err := bookPositions()
	if err != nil {
		return 0, err
	}
 
	count := 0
	for _, fen := range positions[1:] {
		if _, known := book[positionKey(fen)]; !known {
			break
		}
		count++
	}
 
	return count, nil
}
 
// FindOpening returns the most specific named opening the game reached, or
// nil when it never reached one.
func FindOpening(positions []string) (*Opening, error) {
	book, err := bookPositions()
	if err != nil {
		return nil, err
	}
 
	for _, fen := range slices.Backward(positions) {
		if opening := book[positionKey(fen)]; opening.Name != "" {
			return &opening, nil
		}
	}
 
	return nil, nil
}
 
// positionKey keeps the board, side to move and castling rights of a FEN.
func positionKey(fen string) string {
	fields := strings.Fields(fen)
	if len(fields) < 3 {
		return fen
	}
 
	return strings.Join(fields[:3], " ")
}
 