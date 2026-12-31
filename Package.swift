// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "CustomerManagement",
    defaultLocalization: "ja",
    platforms: [.macOS(.v14)],
    dependencies: [
        .package(url: "https://github.com/groue/GRDB.swift", from: "7.12.1"),
    ],
    targets: [
        .target(name: "CustomerCore", dependencies: [.product(name: "GRDB", package: "GRDB.swift")]),
        .executableTarget(name: "CustomerApp", dependencies: ["CustomerCore"]),
        .testTarget(name: "CustomerCoreTests", dependencies: ["CustomerCore", .product(name: "GRDB", package: "GRDB.swift")]),
    ]
)
