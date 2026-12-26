package engine
 
import "math"
 
type MoveStatistics struct {
	TotalMoves int     `json:"totalMoves"`
	Brilliant  int     `json:"brilliant"`
	Great      int     `json:"great"`
	Best       int     `json:"best"`
	Excellent  int     `json:"excellent"`
	Good       int     `json:"good"`
	Book       int     `json:"book"`
	Inaccuracy int     `json:"inaccuracy"`
	Mistake    int     `json:"mistake"`
	Miss       int     `json:"miss"`
	Blunder    int     `json:"blunder"`
	Accuracy   float64 `json:"accuracy"`
}
 
type GameStatistics struct {
	TotalMoves int            `json:"totalMoves"`
	White      MoveStatistics `json:"white"`
	Black      MoveStatistics `json:"black"`
}
 
// CalculateGameStatistics counts each player's classifications and
// estimates their accuracy.
func CalculateGameStatistics(moves []MoveAnalysis) GameStatistics {
	stats := GameStatistics{TotalMoves: len(moves)}
 
	for _, move := range moves {
		if move.Color == "w" {
			updateMoveStatistics(&stats.White, move)
		} else {
			updateMoveStatistics(&stats.Black, move)
		}
	}
 
	stats.White.Accuracy = playerAccuracy(moves, "w")
	stats.Black.Accuracy = playerAccuracy(moves, "b")
 
	return stats
}
 
func updateMoveStatistics(stats *MoveStatistics, move MoveAnalysis) {
	stats.TotalMoves++
 
	switch move.Classification {
	case Brilliant:
		stats.Brilliant++
	case Great:
		stats.Great++
	case Best:
		stats.Best++
	case Excellent:
		stats.Excellent++
	case Good:
		stats.Good++
	case Book:
		stats.Book++
	case Inaccuracy:
		stats.Inaccuracy++
	case Mistake:
		stats.Mistake++
	case Miss:
		stats.Miss++
	case Blunder:
		stats.Blunder++
	}
}
 
// accuracyDecay sets how quickly accuracy falls as expected points are lost.
// Chess.com's formula is private, so this was fitted to the accuracies its
// API reports for real games.
const accuracyDecay = 14.75
 
// playerAccuracy averages the accuracy of each of a player's moves.
func playerAccuracy(moves []MoveAnalysis, color string) float64 {
	total, count := 0.0, 0
 
	for _, move := range moves {
		if move.Color == color {
			total += 100 * math.Exp(-accuracyDecay*move.ExpectedPointsLost)
			count++
		}
	}
 
	if count == 0 {
		return 0
	}
 
	return math.Round(total/float64(count)*100) / 100
}
 