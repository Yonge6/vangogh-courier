#if DEBUG
import Foundation
import WebKit

final class GameSmokeTest: NSObject, WKScriptMessageHandler {
    static func configure(_ configuration: WKWebViewConfiguration) {
        guard ProcessInfo.processInfo.arguments.contains("--verify-game") else { return }
        configuration.websiteDataStore = .nonPersistent()
        let messages = configuration.userContentController
        messages.add(GameSmokeTest(), name: "gameSmokeTest")
        messages.addUserScript(WKUserScript(source: """
        (() => {
          const report = data => window.webkit.messageHandlers.gameSmokeTest.postMessage(data);
          const shown = id => document.getElementById(id)?.classList.contains('hidden') === false;
          const click = selector => document.querySelector(selector).click();
          const privacyVisible = () => getComputedStyle(document.querySelector('#how .how-privacy')).display !== 'none';
          const rect = selector => {
            const node = document.querySelector(selector);
            if (!node) return null;
            const { x, y, width, height } = node.getBoundingClientRect();
            return { x, y, width, height };
          };
          const layout = () => ({
            width: innerWidth, height: innerHeight,
            canvas: rect('#stage canvas'), joystick: rect('#joyBase'),
            joystickArea: rect('#joyZone'), jump: rect('#btnAct'), pause: rect('#btnPause'),
            playing: shown('hud') && !shown('pause')
          });
          const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
          const until = async test => {
            for (let n = 0; n < 120; n++) {
              if (test()) return true;
              await sleep(100);
            }
            return false;
          };
          const test = async () => {
            if (!await until(() => shown('menu') && !shown('loading'))) {
              report({ stage: 'menu failed', url: location.href });
              return;
            }
            const gl = document.querySelector('#stage canvas')?.getContext('webgl2');
            const ext = gl?.getExtension('WEBGL_debug_renderer_info');
            const names = ['vincent', 'bicycle', 'vincent-walk', 'npc-man', 'npc-woman', 'carriage'];
            const models = await Promise.all(names.map(async name => {
              try {
                const response = await fetch('assets/models/' + name + '.glb');
                const header = new DataView(await response.arrayBuffer());
                return response.ok && header.getUint32(0, true) === 0x46546c67;
              } catch { return false; }
            }));
            const paintings = await Promise.all(window.PAINTINGS.map(paint => {
              const image = new Image();
              image.src = 'assets/paintings/' + paint.id + '.jpg';
              return image.decode().then(() => image.naturalWidth > 0, () => false);
            }));
            const fonts = await Promise.all(['500 16px Manrope', '500 16px "Playfair Display"',
              'italic 500 16px "Playfair Display"'].map(font => document.fonts.load(font, 'Swirlstar')
                .then(faces => faces.some(face => face.status === 'loaded'), () => false)));
            let storage = false;
            try {
              localStorage.setItem('swc3_shell_test', 'ok');
              storage = localStorage.getItem('swc3_shell_test') === 'ok';
              localStorage.removeItem('swc3_shell_test');
            } catch {}
            click('#btnHow');
            const menuPrivacy = shown('how') && privacyVisible();
            const newRules = /5/.test(document.querySelector('#howList').textContent);
            click('#how [data-close]');
            report({
              stage: 'menu ready', models, paintings, fonts, storage, menuPrivacy, newRules,
              openPaintings: document.querySelectorAll('#levels .lv:not(.soon):not(.locked):not(.paid)').length,
              appLinkHidden: !shown('btnApp'),
              webGL: gl?.getParameter(gl.VERSION),
              renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
              width: innerWidth, height: innerHeight
            });
            click('#btnGalleryWalk');
            const entered = await until(() => shown('galBack'));
            report({ stage: 'gallery', entered, paintings: window.__swc.gal.spots.length });
            if (entered) click('#galBack');
            click('#btnStart');
            const playing = await until(() => shown('hud') && !shown('pause') &&
              Number(getComputedStyle(document.querySelector('#intro')).opacity) === 0);
            report({ stage: 'first ride', ...layout(), playing, houses: Number(document.querySelector('#hHouses').textContent) });
            if (playing) {
              click('#btnWalk');
              const onFoot = await until(() => window.__swc.P.walk);
              if (onFoot) click('#btnWalk');
              click('#btnGo');
              const destinations = document.querySelectorAll('#goItems .go-item').length;
              if (destinations) click('#goItems .go-item');
              report({ stage: 'exploration', onFoot, remounted: onFoot && !window.__swc.P.walk,
                destinations, target: window.__swc.W.go?.id ?? null });
              click('#btnPause');
              click('#btnPauseHow');
              const ridePrivacyHidden = shown('how') && !privacyVisible();
              click('#how [data-close]');
              const returnedToPause = shown('pause');
              click('#btnResume');
              report({ stage: 'pause and resume', ridePrivacyHidden, returnedToPause, resumed: !shown('pause') });
            }
          };
          addEventListener('visibilitychange', () => report({
            stage: 'visibility', hidden: document.hidden, paused: shown('pause')
          }));
          let resizeFrame;
          addEventListener('resize', () => {
            cancelAnimationFrame(resizeFrame);
            resizeFrame = requestAnimationFrame(() => report({ stage: 'resize', ...layout() }));
          });
          addEventListener('load', () => test().catch(error => report({ stage: 'error', error: String(error) })));
        })();
        """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let data = try? JSONSerialization.data(withJSONObject: message.body, options: [.sortedKeys]),
              let line = String(data: data, encoding: .utf8) else { return }
        print("GameSmokeTest \(line)")
        fflush(stdout)
    }
}
#endif
