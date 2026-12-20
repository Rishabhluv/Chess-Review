package engine

import (
	"context"
	"fmt"
	"github.com/corentings/chess/v2"
	"strings"
)

const (
	minBrilliantPieceValue = 3
	maxBrilliantMoveLoss   = 30
	maxBrilliantEvalLoss   = 100
)

// detectBrilliant checks whether a move sacrifices a valuable piece
// and remains sound after the opponent accepts the sacrifice.

func detectBrilliant(
	ctx context.Context,
	beforeFEN string,
	afterFEN string,
	playedMove string,
	after Analysis,
	centipawnLoss int,
	depth int,
) (bool, error) {

	// The move must be close to Stockfish's best move.
	if centipawnLoss < 0 || centipawnLoss > maxBrilliantMoveLoss {
		return false, nil
	}

	// Ignore promotions and invalid moves in this version.
	if len(playedMove) != 4 {
		return false, nil
	}

	fields := strings.Fields(beforeFEN)
	if len(fields) < 2 {
		return false, fmt.Errorf("invalid FEN")
	}

	mover := fields[1]
	if mover != "w" && mover != "b" {
		return false, fmt.Errorf("invalid active color")
	}

	from := playedMove[:2]
	to := playedMove[2:4]

	movedPiece, err := pieceAtSquare(beforeFEN, from)
	if err != nil {
		return false, err
	}

	// Only consider sacrifices of knights, bishops, rooks or queens.
	if pieceValue(movedPiece) < minBrilliantPieceValue {
		return false, nil
	}

	// Verify the moved piece is still on its destination square.
	pieceAfterMove, err := pieceAtSquare(afterFEN, to)
	if err != nil {
		return false, err
	}

	if pieceAfterMove != movedPiece {
		return false, nil
	}

	// Check whether the opponent's best move captures the sacrificed piece.
	if after.NoLegalMoves || len(after.BestMove) < 4 ||
		after.BestMove == "(none)" || after.BestMove == "0000" {
		return false, nil
	}

	responseTo := after.BestMove[2:4]

	if responseTo == to {
		// The opponent accepts the sacrifice.
		responseFEN, err := applyUCIMove(afterFEN, after.BestMove)
		if err != nil {
			return false, fmt.Errorf("failed to apply capture: %w", err)
		}

		responseAnalysis, err := AnalyzePosition(ctx, responseFEN, depth)
		if err != nil {
			return false, fmt.Errorf(
				"failed to analyse accepted sacrifice: %w",
				err,
			)
		}

		responseScore, err := getWhiteScore(responseFEN, responseAnalysis)
		if err != nil {
			return false, err
		}

		if mover == "b" {
			responseScore = -responseScore
		}

		// The sacrifice must retain sufficient compensation.
		return responseScore >= -maxBrilliantEvalLoss, nil
	}

	// The opponent's best move declines the sacrifice.
	// Check every legal capture of the sacrificed piece.
	worstCaptureScore, found, err := evaluateSacrificeCaptures(
		ctx,
		afterFEN,
		to,
		mover,
		depth,
	)
	if err != nil {
		return false, err
	}

	if !found {
		return false, nil
	}

	// Even the opponent's best capture must leave the original
	// mover with a clear advantage.
	return worstCaptureScore >= maxBrilliantEvalLoss, nil
}

// evaluateSacrificeCaptures analyses every legal capture of the
// sacrificed piece and returns the best result for the opponent,
// expressed from the original mover's perspective.
func evaluateSacrificeCaptures(
	ctx context.Context,
	afterFEN string,
	target string,
	mover string,
	depth int,
) (int, bool, error) {

	fenOption, err := chess.FEN(afterFEN)
	if err != nil {
		return 0, false, fmt.Errorf("invalid FEN: %w", err)
	}

	game := chess.NewGame(fenOption)
	position := game.Position()

	worstScore := 0
	found := false

	// Generate only legal moves.
	for _, move := range position.ValidMoves() {
		uciMove := chess.UCINotation{}.Encode(position, &move)

		// We only want moves that capture the sacrificed piece.
		if len(uciMove) < 4 || uciMove[2:4] != target {
			continue
		}

		responseFEN, err := applyUCIMove(afterFEN, uciMove)
		if err != nil {
			return 0, false, fmt.Errorf(
				"failed to apply legal capture %s: %w",
				uciMove,
				err,
			)
		}

		responseAnalysis, err := AnalyzePosition(ctx, responseFEN, depth)
		if err != nil {
			return 0, false, fmt.Errorf(
				"failed to analyse capture %s: %w",
				uciMove,
				err,
			)
		}

		score, err := getWhiteScore(responseFEN, responseAnalysis)
		if err != nil {
			return 0, false, err
		}

		// Convert evaluation to the original mover's perspective.
		if mover == "b" {
			score = -score
		}

		// The opponent chooses the capture least favourable
		// for the original mover.
		if !found || score < worstScore {
			worstScore = score
		}

		found = true
	}

	return worstScore, found, nil
}

// pieceAtSquare returns the piece occupying a square in a FEN position.
func pieceAtSquare(fen string, square string) (byte, error) {
	fields := strings.Fields(fen)
	if len(fields) == 0 || len(square) != 2 {
		return '.', fmt.Errorf("invalid FEN or square")
	}

	file := int(square[0] - 'a')
	rank := int(square[1] - '1')

	if file < 0 || file > 7 || rank < 0 || rank > 7 {
		return '.', fmt.Errorf("invalid square: %s", square)
	}

	board := strings.Split(fields[0], "/")
	if len(board) != 8 {
		return '.', fmt.Errorf("invalid FEN board")
	}

	row := 7 - rank
	column := 0

	for _, p := range board[row] {
		if p >= '1' && p <= '8' {
			column += int(p - '0')
		} else {
			if column == file {
				return byte(p), nil
			}
			column++
		}
	}

	return '.', nil
}

// Piece values: pawn=1, knight=3, bishop=3, rook=5, queen=9.
func pieceValue(piece byte) int {
	switch strings.ToLower(string(piece)) {
	case "p":
		return 1
	case "n", "b":
		return 3
	case "r":
		return 5
	case "q":
		return 9
	default:
		return 0
	}
}

// calculateMaterialBalance returns White's material minus Black's material.
func calculateMaterialBalance(fen string) (int, error) {
	fields := strings.Fields(fen)

	if len(fields) == 0 {
		return 0, fmt.Errorf("invalid FEN")
	}

	board := strings.Split(fields[0], "/")
	if len(board) != 8 {
		return 0, fmt.Errorf("invalid FEN board")
	}

	balance := 0

	for _, row := range board {
		for _, p := range row {
			if p >= '1' && p <= '8' {
				continue
			}

			value := pieceValue(byte(p))

			if p >= 'A' && p <= 'Z' {
				balance += value
			} else {
				balance -= value
			}
		}
	}

	return balance, nil
}

// calculateMaterialChange calculates material gained and lost
// by White and Black between two positions.
func calculateMaterialChange(beforeFEN, afterFEN string) (
	whiteLost int,
	blackLost int,
	error error,
) {
	beforeBalance, err := calculateMaterialByColor(beforeFEN)
	if err != nil {
		return 0, 0, err
	}

	afterBalance, err := calculateMaterialByColor(afterFEN)
	if err != nil {
		return 0, 0, err
	}

	whiteLost = beforeBalance.White - afterBalance.White
	blackLost = beforeBalance.Black - afterBalance.Black

	return whiteLost, blackLost, nil
}

type MaterialCount struct {
	White int
	Black int
}

// calculateMaterialByColor calculates the total material value
// separately for White and Black.
func calculateMaterialByColor(fen string) (MaterialCount, error) {
	fields := strings.Fields(fen)

	if len(fields) == 0 {
		return MaterialCount{}, fmt.Errorf("invalid FEN")
	}

	rows := strings.Split(fields[0], "/")
	if len(rows) != 8 {
		return MaterialCount{}, fmt.Errorf("invalid FEN board")
	}

	var result MaterialCount

	for _, row := range rows {
		for _, piece := range row {
			if piece >= '1' && piece <= '8' {
				continue
			}

			value := pieceValue(byte(piece))

			if piece >= 'A' && piece <= 'Z' {
				result.White += value
			} else {
				result.Black += value
			}
		}
	}

	return result, nil
}
