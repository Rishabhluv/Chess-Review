package handlers
 
import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
 
	"github.com/gin-gonic/gin"
)
 
func serve(method, path, body string) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)
 
	router := gin.New()
	router.GET("/games/:username/:year/:month", GetChessComGames)
	router.POST("/analyze", AnalyzeGame)
 
	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest(method, path, strings.NewReader(body)))
 
	return response
}
 
func TestInvalidRequestsAreRejected(t *testing.T) {
	tests := []struct {
		name, method, path, body string
	}{
		{"month out of range", http.MethodGet, "/games/erik/2024/13", ""},
		{"year is not a number", http.MethodGet, "/games/erik/abc/01", ""},
		{"missing PGN", http.MethodPost, "/analyze", `{}`},
		{"PGN without moves", http.MethodPost, "/analyze", `{"pgn":"[White \"A\"]\n\n*"}`},
		{"illegal move", http.MethodPost, "/analyze", `{"pgn":"1. e4 e5 2. Ke4 *"}`},
	}
 
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			response := serve(tt.method, tt.path, tt.body)
 
			if response.Code != http.StatusBadRequest {
				t.Errorf("status = %d, want 400: %s", response.Code, response.Body)
			}
		})
	}
}
 
func TestAnalyzeGameStreamsProgressThenResult(t *testing.T) {
	response := serve(http.MethodPost, "/analyze", `{"pgn":"1. e4 e5 2. Nf3 d6 *"}`)
 
	lines := strings.Split(strings.TrimSpace(response.Body.String()), "\n")
 
	// Four moves have five positions, and the result follows.
	if len(lines) != 6 {
		t.Fatalf("got %d lines, want 6: %s", len(lines), response.Body)
	}
 
	var progress struct {
		Type        string
		Done, Total int
	}
	if err := json.Unmarshal([]byte(lines[4]), &progress); err != nil {
		t.Fatal(err)
	}
	if progress.Type != "progress" || progress.Done != 5 || progress.Total != 5 {
		t.Errorf("last progress = %+v", progress)
	}
 
	var result struct {
		Type     string
		Analysis struct {
			Opening struct{ Name string }
			Moves   []json.RawMessage
		}
	}
	if err := json.Unmarshal([]byte(lines[5]), &result); err != nil {
		t.Fatal(err)
	}
	if result.Type != "result" || len(result.Analysis.Moves) != 4 ||
		result.Analysis.Opening.Name != "Philidor Defense" {
		t.Errorf("unexpected result: %s", lines[5])
	}
}