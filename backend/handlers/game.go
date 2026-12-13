package handlers

import (
	"context"
	"net/http"
	"time"

	"chess-review/backend/engine"

	"github.com/gin-gonic/gin"
)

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

	// Step 3: Analyse the game using Stockfish.
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Minute)
	defer cancel()

	results, err := engine.AnalyzeMoves(ctx, parsed, 10)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": err.Error(),
		})
		return
	}

	// Step 4: Calculate game-level statistics.
	statistics := engine.CalculateGameAccuracy(results)

	// Step 5: Return the analysis and statistics.
	c.JSON(http.StatusOK, gin.H{
		"message":    "Game analysed successfully",
		"moves":      results,
		"statistics": statistics,
	})
}
