
package engine

import (
	"bufio"
	"context"
	"fmt"
	"os/exec"
	"strconv"
	"strings"
)

type Analysis struct {
    BestMove     string
    Centipawns   *int
    MateIn       *int
    Depth        int
    NoLegalMoves bool
}

// AnalyzePosition starts Stockfish, analyses a FEN position,
// and returns its evaluation and recommended move.
func AnalyzePosition(ctx context.Context, fen string, depth int) (Analysis, error) {
	var result Analysis

	if depth <= 0 {
		return result, fmt.Errorf("depth must be greater than zero")
	}

	path, err := exec.LookPath("stockfish")
	if err != nil {
		return result, fmt.Errorf("stockfish executable not found: %w", err)
	}

	cmd := exec.CommandContext(ctx, path)

	stdin, err := cmd.StdinPipe()
	if err != nil {
		return result, err
	}

	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return result, err
	}

	if err := cmd.Start(); err != nil {
		return result, err
	}

	defer func() {
		_, _ = fmt.Fprintln(stdin, "quit")
		_ = stdin.Close()
		_ = cmd.Wait()
	}()

	reader := bufio.NewScanner(stdout)
	reader.Buffer(make([]byte, 4096), 1024*1024)

	send := func(command string) error {
		_, err := fmt.Fprintln(stdin, command)
		return err
	}

	// Start UCI communication.
	if err := send("uci"); err != nil {
		return result, err
	}

	for reader.Scan() {
		if strings.TrimSpace(reader.Text()) == "uciok" {
			break
		}
	}

	if err := reader.Err(); err != nil {
		return result, err
	}

	// Wait until Stockfish is ready.
	if err := send("isready"); err != nil {
		return result, err
	}

	for reader.Scan() {
		if strings.TrimSpace(reader.Text()) == "readyok" {
			break
		}
	}

	if err := reader.Err(); err != nil {
		return result, err
	}

	// Set the board position and start analysis.
	if err := send("position fen " + fen); err != nil {
		return result, err
	}

	if err := send(fmt.Sprintf("go depth %d", depth)); err != nil {
		return result, err
	}

	// Read analysis until Stockfish returns its best move.
	for reader.Scan() {
		line := reader.Text()
		fields := strings.Fields(line)

		if len(fields) == 0 {
			continue
		}

		if fields[0] == "info" {
			parseInfo(fields, &result)
		}

		if fields[0] == "bestmove" && len(fields) >= 2 {
			result.BestMove = fields[1]
			break
		}
	}

	if err := reader.Err(); err != nil {
		return result, err
	}

	if result.BestMove == "" {
    return result, fmt.Errorf("stockfish did not return a best move")
}

if result.BestMove == "0000" || result.BestMove == "(none)" {
    result.NoLegalMoves = true
}

	return result, nil
}

func parseInfo(fields []string, result *Analysis) {
	for i := 0; i < len(fields); i++ {
		switch fields[i] {
		case "depth":
			if i+1 < len(fields) {
				result.Depth, _ = strconv.Atoi(fields[i+1])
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
				result.Centipawns = &value
				result.MateIn = nil

			case "mate":
				result.MateIn = &value
				result.Centipawns = nil
			}
		}
	}
}
