package engine
 
import (
	"errors"
	"strings"
 
	"github.com/corentings/chess/v2"
)
 
type ParsedGame struct {
	Positions   []string
	PlayedMoves []string
	MoveCount   int
}
 
func ParsePGN(pgnText string) (ParsedGame, error) {
	if strings.TrimSpace(pgnText) == "" {
		return ParsedGame{}, errors.New("PGN cannot be empty")
	}
 
	// Parse the PGN text.
	pgnOption, err := chess.PGN(strings.NewReader(pgnText))
	if err != nil {
		return ParsedGame{}, err
	}
 
	// Reconstruct the game.
	game := chess.NewGame(pgnOption)
 
	// Extract all board positions as FEN.
	positions := game.Positions()
 
	fenPositions := make([]string, 0, len(positions))
 
	for _, position := range positions {
		fenPositions = append(fenPositions, position.String())
	}
 
	// Extract the actual moves in UCI notation.
	moveHistory := game.MoveHistory()
 
	playedMoves := make([]string, 0, len(moveHistory))
 
	for _, history := range moveHistory {
		move := chess.UCINotation{}.Encode(
			history.PrePosition,
			history.Move,
		)
 
		playedMoves = append(playedMoves, move)
	}
 
	if len(playedMoves) == 0 {
		return ParsedGame{}, errors.New("PGN contains no moves")
	}
 
	return ParsedGame{
		Positions:   fenPositions,
		PlayedMoves: playedMoves,
		MoveCount:   len(playedMoves),
	}, nil
}
 