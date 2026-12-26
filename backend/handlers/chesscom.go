package handlers
 
import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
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
 
type ChessComPlayer struct {
	Username string `json:"username"`
	Rating   int    `json:"rating"`
	Result   string `json:"result"`
}
 
type ChessComGame struct {
	URL         string         `json:"url"`
	PGN         string         `json:"pgn"`
	TimeControl string         `json:"time_control"`
	EndTime     int64          `json:"end_time"`
	Rated       bool           `json:"rated"`
	TimeClass   string         `json:"time_class"`
	Rules       string         `json:"rules"`
	White       ChessComPlayer `json:"white"`
	Black       ChessComPlayer `json:"black"`
}
 
type ChessComGamesResponse struct {
	Games []ChessComGame `json:"games"`
}
 
func GetChessComGames(c *gin.Context) {
	// Read username, year and month from URL parameters.
	username := strings.TrimSpace(c.Param("username"))
 
	year, err := strconv.Atoi(c.Param("year"))
	if err != nil || year < 1 || year > 9999 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Invalid year",
		})
		return
	}
 
	month, err := strconv.Atoi(c.Param("month"))
	if err != nil || month < 1 || month > 12 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Month must be between 1 and 12",
		})
		return
	}
 
	if username == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Chess.com username is required",
		})
		return
	}
 
	// Build the Chess.com API URL.
	apiURL := fmt.Sprintf(
		"https://api.chess.com/pub/player/%s/games/%04d/%02d",
		url.PathEscape(username), year, month,
	)
 
	// Create an HTTP request.
	req, err := http.NewRequest(http.MethodGet, apiURL, nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"error": "Could not create Chess.com request",
		})
		return
	}
 
	req.Header.Set("User-Agent", "ChessReview/1.0")
 
	// Send the request with a 15-second timeout.
	client := &http.Client{
		Timeout: 15 * time.Second,
	}
 
	resp, err := client.Do(req)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{
			"error": "Could not connect to Chess.com",
		})
		return
	}
	defer resp.Body.Close()
 
	// Handle unsuccessful responses.
	if resp.StatusCode != http.StatusOK {
		if resp.StatusCode == http.StatusNotFound {
			c.JSON(http.StatusNotFound, gin.H{
				"error": "Chess.com player or game archive not found",
			})
			return
		}
 
		c.JSON(http.StatusBadGateway, gin.H{
			"error": "Chess.com API returned an unsuccessful response",
		})
		return
	}
 
	// Decode Chess.com's JSON response.
	var result ChessComGamesResponse
 
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		c.JSON(http.StatusBadGateway, gin.H{
			"error": "Could not read Chess.com response",
		})
		return
	}
 
	// Return the games to our frontend.
	c.JSON(http.StatusOK, gin.H{
		"username": username,
		"year":     year,
		"month":    month,
		"games":    result.Games,
	})
}
 