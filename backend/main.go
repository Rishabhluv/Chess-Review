package main
 
import (
	"log"
	"os"
 
	"chess-review/backend/handlers"
 
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)
 
func main() {
	router := gin.Default()
	router.Use(cors.Default())
 
	router.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":  "ok",
			"message": "Chess Review server is running!",
		})
	})
 
	router.GET(
		"/api/v1/chesscom/:username/archives",
		handlers.GetChessComArchives,
	)
 
	router.GET(
		"/api/v1/chesscom/:username/games/:year/:month",
		handlers.GetChessComGames,
	)
 
	router.POST(
		"/api/v1/games/analyze",
		handlers.AnalyzeGame,
	)
 
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
 
	if err := router.Run(":" + port); err != nil {
		log.Fatal(err)
	}
}