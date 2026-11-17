import UIKit

final class StatusChipReader {
    private var lastReading: ChipReading?
    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    static var isSupported: Bool {
        #if compiler(>=6.4)
        if #available(iOS 27.1, *) { return true }
        #endif

        return false
    }

    func current(in view: UIView, isTransitioning: Bool) -> ChipReading? {
        guard !isTransitioning, view.window?.windowScene?.activationState == .foregroundActive else { return nil }

        refresh(in: view)

        guard let reading = lastReading else {
            lastReading = nil
            return nil
        }
        guard StatusChip.isPlausible(reading.frame, bounds: view.bounds, insets: view.safeAreaInsets) else {
            lastReading = nil
            return nil
        }

        return reading
    }

    private func refresh(in view: UIView) {
        lastReading = nil

        #if compiler(>=6.4)
        guard #available(iOS 27.1, *) else { return }

        let regions = view.reservedRegions(kind: .occlusion).map { $0.frame }

        lastReading = reading(from: regions, in: view)
        #endif
    }

    private func reading(from regions: [CGRect], in view: UIView) -> ChipReading? {
        guard let chip = StatusChip.pick(from: regions) else { return nil }

        let insets = view.safeAreaInsets
        let isRightLane = insets.right > 0
        let camera = StatusChip.camera(in: chip, from: regions)

        if StatusChip.isPlausible(chip, bounds: view.bounds, insets: insets) {
            if let camera = camera {
                ChipOffset.save(StatusChip.offset(of: camera, in: chip, isRightLane: isRightLane), to: defaults)
            }
        }

        let axis = StatusChip.axisX(
            of: chip,
            camera: camera,
            offset: ChipOffset.load(from: defaults),
            isRightLane: isRightLane
        )

        return ChipReading(frame: chip, axisX: axis)
    }
}
