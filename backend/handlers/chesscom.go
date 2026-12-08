
package handlers

import (
	"encoding/json"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type ChessComArchivesResponse struct {
	Archives []string `json:"archives"`
}

func GetChessComArchives(c *gin.Context) {
	// Read the username from the URL.
	username := strings.TrimSpace(c.Param("username"))

	if username == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Chess.com username is required",
		})
		return
	}

	// Build the Chess.com API URL.
	apiURL := "https://api.chess.com/pub/player/" +
		url.PathEscape(username) + "/games/archives"

	// Create a request to Chess.com.
	req, err := http.NewRequest(http.MethodGet, apiURL, nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Could not create Chess.com request",
		})
		return
	}

	req.Header.Set("User-Agent", "ChessReview/1.0")

	// Send the request, with a 10-second timeout.
	client := &http.Client{
		Timeout: 10 * time.Second,
	}

	resp, err := client.Do(req)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{
			"error": "Could not connect to Chess.com",
		})
		return
	}
	defer resp.Body.Close()

	// Handle unsuccessful responses from Chess.com.
	if resp.StatusCode != http.StatusOK {
		if resp.StatusCode == http.StatusNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Chess.com player not found",
			})
			return
		}

		c.JSON(http.StatusBadGateway, gin.H{
			"error": "Chess.com API returned an unsuccessful response",
		})
		return
	}

	// Decode Chess.com's JSON response.
	var result ChessComArchivesResponse

	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		c.JSON(http.StatusBadGateway, gin.H{
			"error": "Could not read Chess.com response",
		})
		return
	}

	// Send the archive URLs back to our frontend.
	c.JSON(http.StatusOK, gin.H{
		"username": username,
		"archives": result.Archives,
	})
}
