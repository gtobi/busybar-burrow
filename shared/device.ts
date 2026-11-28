/**
 * The app's hands. A script on the bar has none of its own: to draw, to play a sound and to read its settings it
 * asks the bar's own web server, at `localhost`. Nothing leaves the bar.
 *
 * The app template brings a client for this, the class `BusyBar` of `@busy-app/busy-lib`: a method for every call
 * the bar has, over a general request library. The build packs all of it into the app's one script, where it
 * was 28 of 59 KB, and the heap's peak follows the script's size. Burrow used four of its calls. So this is a
 * client of the app's own for those four, and the library's is not packed in.
 *
 * It sends what the library sends. The bar's API has a version, and the bar wants it named in every request: it
 * is asked once. Where the bar answers that the version is not its own (405), it is asked again and the request
 * is sent once more. A request the bar refuses is an error with the bar's own reason.
 *
 * No timeout of its own: the bar ends a request after five seconds without data, and the screen gives a drawing
 * up that was not answered (shared/screen.ts).
 */

/** What the bar answers a request with: as much of a `Response` as is read here. */
type Answer = { ok: boolean; status: number; text(): Promise<string> };

/** The bar's `fetch`, as far as it is used. It is given to the device, so that it can be tried with a made-up bar. */
export type Send = (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<Answer>;

/** What the bar is to draw (POST /api/display/draw): the app's name, a priority, and the elements. */
type Drawing = { application_name: string; priority: number; elements: Record<string, unknown>[] };

/**
 * The bar at an address: `localhost` for the bar the app runs on, which is what the build sets. A full
 * `http://...` is taken as it is.
 */
export function createDevice(send: Send, addr: string) {
  const base = `${addr.indexOf("://") < 0 ? "http://" : ""}${addr}/api/`;
  /** The version of the bar's API. Empty: not asked yet, or to be asked again. */
  let version = "";

  /** One request: with the version, where it is known, and a body as JSON, where there is one. */
  function request(method: string, path: string, body?: unknown): Promise<Answer> {
    const headers: Record<string, string> = {};
    if (version) headers["X-API-Sem-Ver"] = version;
    if (body === undefined) return send(base + path, { method, headers });
    headers["Content-Type"] = "application/json";
    return send(base + path, { method, headers, body: JSON.stringify(body) });
  }

  /** What an answer holds: its JSON. Of a refusal: an error with the reason the bar gives, or the status. */
  async function read(answer: Answer): Promise<unknown> {
    const text = await answer.text();
    let data: unknown = text;
    try {
      data = JSON.parse(text);
    } catch {
      // Not JSON: the text is all there is.
    }
    if (answer.ok) return data;
    const said = data as { error?: unknown; message?: unknown } | null;
    throw new Error(String((said && (said.error || said.message)) || text || `HTTP ${answer.status}`));
  }

  async function ask(): Promise<void> {
    version = "";
    const said = (await read(await request("GET", "version"))) as { api_semver?: string } | null;
    if (!said || !said.api_semver) throw new Error("no API version");
    version = said.api_semver;
  }

  async function call(method: string, path: string, body?: unknown): Promise<unknown> {
    if (!version) await ask();
    let answer = await request(method, path, body);
    if (answer.status === 405) {
      // The version named is not the bar's: it has another firmware since it was asked.
      await answer.text();
      await ask();
      answer = await request(method, path, body);
    }
    return read(answer);
  }

  return {
    draw: (drawing: Drawing): Promise<unknown> => call("POST", "display/draw", drawing),
    /** Takes everything the app has drawn off both displays. */
    clear: (of: { application_name: string }): Promise<unknown> => call("DELETE", "display/draw", of),
    /** Plays one of the app's own sound files, by its path in the app. */
    play: (sound: { application_name: string; path: string }): Promise<unknown> => call("POST", "audio/play", sound),
    /** What the person saved on the settings page of the app with this id: `{ values }`. */
    settings: (id: string): Promise<unknown> => call("GET", `apps/settings?app_id=${encodeURIComponent(id)}`),
  };
}
