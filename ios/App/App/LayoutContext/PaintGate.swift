struct PaintGate {
    private(set) var activeRevision: Int?
    private(set) var paintedRevision: Int?

    var hasPaintedActiveLayout: Bool {
        guard let active = activeRevision, let painted = paintedRevision else { return false }

        return painted >= active
    }

    @discardableResult
    mutating func recordActive(_ revision: Int) -> Bool {
        guard activeRevision == nil else { return false }

        activeRevision = revision

        return true
    }

    @discardableResult
    mutating func recordPaint(_ revision: Int) -> Bool {
        paintedRevision = max(paintedRevision ?? revision, revision)

        return hasPaintedActiveLayout
    }
}
