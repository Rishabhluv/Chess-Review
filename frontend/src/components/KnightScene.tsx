import { Component, lazy, Suspense, type ReactNode } from "react";
 
// Three.js is large, so it only loads when the home screen is shown.
const Knight3D = lazy(() => import("./Knight3D.tsx"));
 
const fallback = <img className="knight-fallback" src="/pieces/wN.svg" alt="" />;
 
// Shows a flat knight when 3D graphics are unavailable.
class KnightBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
 
  static getDerivedStateFromError() {
    return { failed: true };
  }
 
  render() {
    return this.state.failed ? fallback : this.props.children;
  }
}
 
function KnightScene() {
  return (
    <div className="knight" aria-hidden="true">
      <KnightBoundary>
        <Suspense fallback={fallback}>
          <Knight3D />
        </Suspense>
      </KnightBoundary>
    </div>
  );
}
 
export default KnightScene;