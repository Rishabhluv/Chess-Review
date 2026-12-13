package engine

import "math"

type MoveStatistics struct {
	TotalMoves int     `json:"totalMoves"`
	Best       int     `json:"best"`
	Excellent  int     `json:"excellent"`
	Good       int     `json:"good"`
	Inaccuracy int     `json:"inaccuracy"`
	Mistake    int     `json:"mistake"`
	Blunder    int     `json:"blunder"`
	Accuracy   float64 `json:"accuracy"`
}

type GameStatistics struct {
	TotalMoves int            `json:"totalMoves"`
	White      MoveStatistics `json:"white"`
	Black      MoveStatistics `json:"black"`
}

func CalculateGameStatistics(moves []MoveAnalysis) GameStatistics {
	var stats GameStatistics

	stats.TotalMoves = len(moves)

	for i, move := range moves {
		// Even indexes are White's moves; odd indexes are Black's.
		if i%2 == 0 {
			stats.White.TotalMoves++
			updateMoveStatistics(&stats.White, move)
		} else {
			stats.Black.TotalMoves++
			updateMoveStatistics(&stats.Black, move)
		}
	}

	stats.White.Accuracy = calculateAccuracy(stats.White)
	stats.Black.Accuracy = calculateAccuracy(stats.Black)

	return stats
}

func updateMoveStatistics(stats *MoveStatistics, move MoveAnalysis) {
	switch move.Classification {
	case "Best":
		stats.Best++
	case "Excellent":
		stats.Excellent++
	case "Good":
		stats.Good++
	case "Inaccuracy":
		stats.Inaccuracy++
	case "Mistake":
		stats.Mistake++
	case "Blunder":
		stats.Blunder++
	}
}

func calculateAccuracy(stats MoveStatistics) float64 {
	if stats.TotalMoves == 0 {
		return 0
	}

	totalLoss := 0

	// The classification counts are separate from CPL.
	// We calculate accuracy using the actual centipawn loss.
	// Note: this is an approximate project-specific metric.
	//
	// The caller's moves are used to calculate the average CPL
	// in CalculateGameStatisticsWithMoves.
	_ = totalLoss

	return 0
}

// CalculateGameAccuracy calculates a separate estimated accuracy
// for each player using their average centipawn loss.
func CalculateGameAccuracy(moves []MoveAnalysis) GameStatistics {
	stats := CalculateGameStatistics(moves)

	var whiteLoss, blackLoss int

	for i, move := range moves {
		if i%2 == 0 {
			whiteLoss += move.CentipawnLoss
		} else {
			blackLoss += move.CentipawnLoss
		}
	}

	stats.White.Accuracy = accuracyFromLoss(
		whiteLoss,
		stats.White.TotalMoves,
	)

	stats.Black.Accuracy = accuracyFromLoss(
		blackLoss,
		stats.Black.TotalMoves,
	)

	return stats
}

func accuracyFromLoss(totalLoss, totalMoves int) float64 {
	if totalMoves == 0 {
		return 0
	}

	averageLoss := float64(totalLoss) / float64(totalMoves)

	accuracy := 100 * math.Exp(-0.003*averageLoss)

	return math.Round(accuracy*100) / 100
}
