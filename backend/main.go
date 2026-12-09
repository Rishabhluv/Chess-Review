package main

import (
    "github.com/gin-gonic/gin"
    "chess-review/backend/handlers"
)
import "github.com/gin-contrib/cors"

func main() {
    router := gin.Default()
    router.Use(cors.Default())

    router.GET("/health", func(c *gin.Context) {
        c.JSON(200, gin.H{
            "status":  "ok",
            "message": "Chess Review server is running!",
        })
    })

    router.POST("/api/v1/games/upload", handlers.UploadGame)

    router.GET(
    "/api/v1/chesscom/:username/archives",
    handlers.GetChessComArchives,
    )

    router.GET(
    "/api/v1/chesscom/:username/games/:year/:month",
    handlers.GetChessComGames,
    )

    router.Run(":8080")
}