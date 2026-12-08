package handlers

import (
    "net/http"

    "github.com/gin-gonic/gin"
)

func UploadGame(c *gin.Context) {
    file, err := c.FormFile("pgn")

    if err != nil {
        c.JSON(http.StatusBadRequest, gin.H{
            "error": "PGN file is required",
        })
        return
    }

    c.JSON(http.StatusOK, gin.H{
        "message":  "PGN file received successfully",
        "filename": file.Filename,
        "size":     file.Size,
    })
}