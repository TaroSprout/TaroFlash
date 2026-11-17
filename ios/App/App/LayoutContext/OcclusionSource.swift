import UIKit

protocol OcclusionSource {
    @MainActor func regions(in view: UIView) -> [CGRect]
}

struct SystemOcclusionSource: OcclusionSource {
    @MainActor func regions(in view: UIView) -> [CGRect] {
        #if compiler(>=6.4)
        if #available(iOS 27.1, *) { return view.reservedRegions(kind: .occlusion).map { $0.frame } }
        #endif

        return []
    }
}
