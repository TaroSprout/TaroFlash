import CoreGraphics

struct LayoutSnapshot: Codable, Equatable {
    struct Insets: Codable, Equatable {
        var top: CGFloat
        var right: CGFloat
        var bottom: CGFloat
        var left: CGFloat
    }

    struct Chip: Codable, Equatable {
        var x: CGFloat
        var y: CGFloat
        var width: CGFloat
        var height: CGFloat
        var axisX: CGFloat

        var isFinite: Bool {
            return [x, y, width, height, axisX].allSatisfy { $0.isFinite }
        }

        enum CodingKeys: String, CodingKey {
            case x, y, width, height
            case axisX = "axis_x"
        }
    }

    var width: CGFloat
    var viewportHeight: CGFloat
    var insets: Insets
    var statusChip: Chip?

    enum CodingKeys: String, CodingKey {
        case width, insets
        case viewportHeight = "viewport_height"
        case statusChip = "status_chip"
    }
}
