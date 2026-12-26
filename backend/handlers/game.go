package handlers
 
import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"
 
	"chess-review/backend/engine"
 
	"github.com/gin-gonic/gin"
)
 
const analysisDepth = 14
 
type AnalyzeGameRequest struct {
	PGN string `json:"pgn" binding:"required"`
}
 
func AnalyzeGame(c *gin.Context) {
	// Step 1: Receive the PGN from the frontend.
	var request AnalyzeGameRequest
 
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Valid PGN is required",
		})
		return
	}
 
	// Step 2: Parse the PGN.
	parsed, err := engine.ParsePGN(request.PGN)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": err.Error(),
		})
		return
	}
 
	// Step 3: Find the opening.
	opening, err := engine.FindOpening(parsed.Positions)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": err.Error(),
		})
		return
	}
 
	// Step 4: Analyse the game using Stockfish. The response is a stream of
	// JSON lines: progress updates, then one result or error.
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Minute)
	defer cancel()
 
	c.Header("Content-Type", "application/x-ndjson")
	c.Status(http.StatusOK)
 
	send := func(message gin.H) {
		// A failed write means the client left, which also cancels ctx.
		_ = json.NewEncoder(c.Writer).Encode(message)
		c.Writer.Flush()
	}
 
	results, err := engine.AnalyzeMoves(ctx, parsed, analysisDepth, func(done, total int) {
		send(gin.H{"type": "progress", "done": done, "total": total})
	})
	if err != nil {
		message := err.Error()
		if errors.Is(err, context.DeadlineExceeded) {
			message = "Analysis took too long. Please try again."
		}
 
		send(gin.H{"type": "error", "error": message})
		return
	}
 
	// Step 5: Return the analysis and game-level statistics.
	send(gin.H{
		"type": "result",
		"analysis": gin.H{
			"opening":    opening,
			"moves":      results,
			"statistics": engine.CalculateGameStatistics(results),
		},
	})
}