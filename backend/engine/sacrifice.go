package engine
 
import "github.com/corentings/chess/v2"
 
const (
	// Giving up a rook for a minor piece is the smallest real sacrifice.
	minSacrificeValue = 2
	minPieceValue     = 3
)
 
// isSacrifice reports whether a move voluntarily lets the opponent win a
// piece for less than it is worth. Even trades, defended pieces and pieces
// that were lost whatever the player did are not sacrifices.
func isSacrifice(position *chess.Position, played *chess.Move) bool {
	if materialOffered(position, played) < minSacrificeValue {
		return false
	}
 
	for _, move := range position.ValidMoves() {
		if materialOffered(position, &move) < minSacrificeValue {
			return true
		}
	}
 
	return false
}
 
// materialOffered returns the material the opponent can win after a move,
// minus whatever the move itself gained.
func materialOffered(position *chess.Position, move *chess.Move) int {
	next := position.Update(move)
	offered := 0
 
	for _, capture := range next.ValidMoves() {
		value := capturedValue(next, &capture)
		if value < minPieceValue {
			continue
		}
 
		// Whatever can be won straight back was not really given up.
		offered = max(offered, value-bestCaptureGain(next.Update(&capture)))
	}
 
	return offered - moveGain(position, move)
}
 
// bestCaptureGain returns the most material the side to move can win with a
// single exchange, or zero when no capture is profitable.
func bestCaptureGain(position *chess.Position) int {
	best := 0
 
	for _, move := range position.ValidMoves() {
		if capturedValue(position, &move) > 0 {
			best = max(best, exchangeGain(position, &move))
		}
	}
 
	return best
}
 
// exchangeGain returns the material a move wins once both sides have
// finished capturing on its destination square.
func exchangeGain(position *chess.Position, move *chess.Move) int {
	gain := moveGain(position, move)
	next := position.Update(move)
 
	var recapture *chess.Move
	cheapest := 0
 
	for _, reply := range next.ValidMoves() {
		if reply.S2() != move.S2() {
			continue
		}
 
		attacker := attackerValue(next.Board().Piece(reply.S1()).Type())
		if recapture == nil || attacker < cheapest {
			recapture = &reply
			cheapest = attacker
		}
	}
 
	if recapture == nil {
		return gain
	}
 
	return gain - max(0, exchangeGain(next, recapture))
}
 
// moveGain returns the material a move wins immediately.
func moveGain(position *chess.Position, move *chess.Move) int {
	gain := capturedValue(position, move)
 
	if move.Promo() != chess.NoPieceType {
		gain += pieceValue(move.Promo()) - pieceValue(chess.Pawn)
	}
 
	return gain
}
 
func capturedValue(position *chess.Position, move *chess.Move) int {
	if move.HasTag(chess.EnPassant) {
		return pieceValue(chess.Pawn)
	}
 
	return pieceValue(position.Board().Piece(move.S2()).Type())
}
 
func pieceValue(piece chess.PieceType) int {
	switch piece {
	case chess.Pawn:
		return 1
	case chess.Knight, chess.Bishop:
		return 3
	case chess.Rook:
		return 5
	case chess.Queen:
		return 9
	default:
		return 0
	}
}
 
// attackerValue ranks capturing pieces so that the king captures last.
func attackerValue(piece chess.PieceType) int {
	if piece == chess.King {
		return 100
	}
 
	return pieceValue(piece)
}
 