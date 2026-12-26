package engine
 
import (
	"math"
 
	"github.com/corentings/chess/v2"
)
 
// Move classifications, following Chess.com's published definitions:
// https://support.chess.com/en/articles/8572705
const (
	Brilliant  = "Brilliant"
	Great      = "Great"
	Best       = "Best"
	Excellent  = "Excellent"
	Good       = "Good"
	Book       = "Book"
	Inaccuracy = "Inaccuracy"
	Mistake    = "Mistake"
	Miss       = "Miss"
	Blunder    = "Blunder"
)
 
// Upper limits of expected points lost, as published by Chess.com.
const (
	excellentLimit  = 0.02
	goodLimit       = 0.05
	inaccuracyLimit = 0.10
	mistakeLimit    = 0.20
)
 
// Chess.com describes the special classifications only in words. These
// limits are this project's interpretation of them.
const (
	// A Brilliant move must not leave the player worse...
	brilliantMinChance = 0.45
	// ...or be played when another move was already completely winning.
	brilliantMaxAlternative = 0.90
 
	// A Great move is this much better than every other move...
	greatMinGap = 0.15
	// ...and leaves the player at least about equal.
	greatMinChance = 0.40
	// Simply taking this much free material is not a Great move.
	obviousCaptureGain = 2
 
	// A Miss hands back what the opponent's error gave away, but leaves
	// the player no more than this much worse than before the error.
	missMaxDrop = 0.10
	// The player is no longer clearly winning after a Miss.
	missMaxChance = 0.75
)
 
// winChance converts an evaluation into the expected points (0 to 1) of the
// side to move. Chess.com does not publish its rating-based curve, so this
// uses the one Lichess fitted to real games: https://lichess.org/page/accuracy
func winChance(analysis Analysis) float64 {
	if analysis.MateIn != nil {
		if *analysis.MateIn > 0 {
			return 1
		}
 
		return 0
	}
 
	if analysis.Centipawns == nil {
		return 0.5
	}
 
	return 1 / (1 + math.Exp(-0.00368208*float64(*analysis.Centipawns)))
}
 
// moveFacts is everything needed to classify one move. All chances are
// expected points from the perspective of the player making the move.
type moveFacts struct {
	position *chess.Position
	played   *chess.Move
	previous *chess.Move // opponent's last move, nil on the first move
 
	isBook bool
	isBest bool // the engine's first choice
 
	after float64 // chance after the played move
	loss  float64 // expected points lost
 
	// Chance after the best move other than the one played.
	// Nil when the move was forced.
	alternative *float64
 
	// Chance before the opponent's last move, and what that move gave away.
	beforeOpponent float64
	opponentLoss   float64
}
 
func classifyMove(facts moveFacts) string {
	switch {
	case facts.isBook:
		return Book
	case isBrilliant(facts):
		return Brilliant
	case isGreat(facts):
		return Great
	case facts.isBest:
		return Best
	case isMiss(facts):
		return Miss
	default:
		return classifyLoss(facts.loss)
	}
}
 
func classifyLoss(loss float64) string {
	switch {
	case loss <= excellentLimit:
		return Excellent
	case loss <= goodLimit:
		return Good
	case loss <= inaccuracyLimit:
		return Inaccuracy
	case loss <= mistakeLimit:
		return Mistake
	default:
		return Blunder
	}
}
 
// isBrilliant: a sound piece sacrifice that is best or nearly best.
func isBrilliant(facts moveFacts) bool {
	return facts.alternative != nil &&
		(facts.isBest || facts.loss <= excellentLimit) &&
		facts.after >= brilliantMinChance &&
		*facts.alternative < brilliantMaxAlternative &&
		isSacrifice(facts.position, facts.played)
}
 
// isGreat: the only move that keeps or changes the outcome of the game.
func isGreat(facts moveFacts) bool {
	if facts.alternative == nil || !facts.isBest ||
		facts.after < greatMinChance ||
		facts.after-*facts.alternative < greatMinGap {
		return false
	}
 
	if capturedValue(facts.position, facts.played) == 0 {
		return true
	}
 
	isRecapture := facts.previous != nil &&
		facts.previous.S2() == facts.played.S2()
 
	return !isRecapture &&
		exchangeGain(facts.position, facts.played) < obviousCaptureGain
}
 
// isMiss: failing to punish the opponent's mistake.
func isMiss(facts moveFacts) bool {
	return facts.opponentLoss > inaccuracyLimit &&
		facts.loss > inaccuracyLimit &&
		facts.after <= missMaxChance &&
		facts.after >= facts.beforeOpponent-missMaxDrop
}
 