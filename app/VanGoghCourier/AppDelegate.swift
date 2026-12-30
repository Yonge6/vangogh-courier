import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var game: GameViewController? { window?.rootViewController as? GameViewController }

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("--run-storekit-tests") {
            window.rootViewController = UIViewController()
        } else {
            window.rootViewController = GameViewController(store: FullVersionStore())
        }
        #else
        window.rootViewController = GameViewController(store: FullVersionStore())
        #endif
        self.window = window
        window.makeKeyAndVisible()
    }

    func sceneWillResignActive(_ scene: UIScene) {
        game?.setSceneActive(false)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        game?.setSceneActive(true)
    }
}
