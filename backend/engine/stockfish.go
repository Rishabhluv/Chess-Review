package engine
 
import (
	"bufio"
	"context"
	"fmt"
	"io"
	"os/exec"
	"slices"
	"strconv"
	"strings"
)
 
// Analysis is an engine evaluation from the side to move's perspective.
type Analysis struct {
	BestMove     string
	Centipawns   *int
	MateIn       *int
	Depth        int
	NoLegalMoves bool
 
	// Line is how the engine expects play to continue, in UCI notation,
	// starting with BestMove.
	Line []string
}
 
// maxLineLength keeps only the reliable start of the engine's line.
const maxLineLength = 8
 
// PositionEvaluation holds the engine's two best lines for a position.
// Second is nil when the side to move has fewer than two legal moves.
type PositionEvaluation struct {
	Best   Analysis
	Second *Analysis
}
 
// Engine is a running Stockfish process that can evaluate many positions.
// It is not safe for concurrent use.
type Engine struct {
	cmd    *exec.Cmd
	stdin  io.WriteCloser
	stdout *bufio.Scanner
}
 
// NewEngine starts Stockfish. The process is killed when ctx is cancelled.
func NewEngine(ctx context.Context) (*Engine, error) {
	path, err := exec.LookPath("stockfish")
	if err != nil {
		return nil, fmt.Errorf("stockfish executable not found: %w", err)
	}
 
	cmd := exec.CommandContext(ctx, path)
 
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
 
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}
 
	if err := cmd.Start(); err != nil {
		return nil, err
	}
 
	scanner := bufio.NewScanner(stdout)
	scanner.Buffer(make([]byte, 4096), 1024*1024)
 
	e := &Engine{cmd: cmd, stdin: stdin, stdout: scanner}
 
	if err := e.send("uci"); err != nil {
		e.Close()
		return nil, err
	}
 
	if err := e.waitFor("uciok"); err != nil {
		e.Close()
		return nil, err
	}
 
	if err := e.send("setoption name MultiPV value 2"); err != nil {
		e.Close()
		return nil, err
	}
 
	return e, nil
}
 
// Close stops the engine process.
func (e *Engine) Close() {
	_ = e.send("quit")
	_ = e.stdin.Close()
	_ = e.cmd.Wait()
}
 
// Evaluate analyses the position reached by playing UCI moves from startFEN.
// Passing the moves lets the engine recognise repetitions.
func (e *Engine) Evaluate(startFEN string, moves []string, depth int) (PositionEvaluation, error) {
	var result PositionEvaluation
 
	if depth <= 0 {
		return result, fmt.Errorf("depth must be greater than zero")
	}
 
	// Clearing the hash keeps results independent of evaluation order.
	if err := e.send("ucinewgame"); err != nil {
		return result, err
	}
 
	if err := e.send("isready"); err != nil {
		return result, err
	}
 
	if err := e.waitFor("readyok"); err != nil {
		return result, err
	}
 
	position := "position fen " + startFEN
	if len(moves) > 0 {
		position += " moves " + strings.Join(moves, " ")
	}
 
	if err := e.send(position); err != nil {
		return result, err
	}
 
	if err := e.send(fmt.Sprintf("go depth %d", depth)); err != nil {
		return result, err
	}
 
	for e.stdout.Scan() {
		fields := strings.Fields(e.stdout.Text())
		if len(fields) == 0 {
			continue
		}
 
		if fields[0] == "info" {
			line, number, ok := parseInfo(fields)
			if !ok {
				continue
			}
 
			switch number {
			case 1:
				result.Best = line
			case 2:
				result.Second = &line
			}
		}
 
		if fields[0] == "bestmove" && len(fields) >= 2 {
			result.Best.BestMove = fields[1]
			result.Best.NoLegalMoves = fields[1] == "(none)" || fields[1] == "0000"
 
			if len(result.Best.Line) > 0 && result.Best.Line[0] != fields[1] {
				result.Best.Line = []string{fields[1]}
			}
 
			return result, nil
		}
	}
 
	return result, e.readError("stockfish did not return a best move")
}
 
// AnalyzePosition evaluates a single FEN position with a temporary engine.
func AnalyzePosition(ctx context.Context, fen string, depth int) (Analysis, error) {
	e, err := NewEngine(ctx)
	if err != nil {
		return Analysis{}, err
	}
	defer e.Close()
 
	result, err := e.Evaluate(fen, nil, depth)
 
	return result.Best, err
}
 
func (e *Engine) send(command string) error {
	_, err := fmt.Fprintln(e.stdin, command)
	return err
}
 
func (e *Engine) waitFor(token string) error {
	for e.stdout.Scan() {
		if strings.TrimSpace(e.stdout.Text()) == token {
			return nil
		}
	}
 
	return e.readError("stockfish stopped before sending " + token)
}
 
func (e *Engine) readError(message string) error {
	if err := e.stdout.Err(); err != nil {
		return fmt.Errorf("%s: %w", message, err)
	}
 
	return fmt.Errorf("%s", message)
}
 
// parseInfo reads a UCI "info" line and returns its evaluation and MultiPV
// number. Lines without an exact score are ignored.
func parseInfo(fields []string) (Analysis, int, bool) {
	var line Analysis
	number := 1
 
	for i := 1; i < len(fields); i++ {
		switch fields[i] {
		case "string", "lowerbound", "upperbound":
			return Analysis{}, 0, false
 
		case "depth":
			if i+1 < len(fields) {
				line.Depth, _ = strconv.Atoi(fields[i+1])
			}
 
		case "multipv":
			if i+1 < len(fields) {
				number, _ = strconv.Atoi(fields[i+1])
			}
 
		case "score":
			if i+2 >= len(fields) {
				continue
			}
 
			value, err := strconv.Atoi(fields[i+2])
			if err != nil {
				continue
			}
 
			switch fields[i+1] {
			case "cp":
				line.Centipawns = &value
			case "mate":
				line.MateIn = &value
			}
 
		case "pv":
			if i+1 < len(fields) {
				line.BestMove = fields[i+1]
				line.Line = slices.Clone(fields[i+1 : min(i+1+maxLineLength, len(fields))])
			}
 
			return line, number, line.Centipawns != nil || line.MateIn != nil
		}
	}
 
	return line, number, line.Centipawns != nil || line.MateIn != nil
}
