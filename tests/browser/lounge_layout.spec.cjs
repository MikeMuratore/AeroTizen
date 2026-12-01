const { test, expect } = require("./launcher_fixture.cjs");
const { watcherStatus } = require("./watcher_helpers.cjs");

test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", (route) => route.fulfill({ body: "{}" }));
  await page.route("http://127.0.0.1:47790/**", (route) =>
    route.fulfill({ json: watcherStatus(route.request().url()) }),
  );
  await page.addInitScript(() => {
    if (!localStorage.getItem("aerotizen.settings.v1")) {
      localStorage.setItem(
        "aerotizen.settings.v1",
        JSON.stringify({
          homeLayout: "lounge",
          home: ["demo0", "demo1", "demo3", "demo6"],
          showWeather: false,
          showDate: false,
          background: "black",
        }),
      );
    }
  });
});

// The browser is needed for real remote focus, image filters, drawer clipping,
// and focus restoration across the registered Home controls.
test("Lounge remote journey: dock, artwork, app drawer, gaming and settings", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.waitForFunction(() => AeroTizen.apps?.getSnapshot().ready);
  const dock = page.locator("#lounge-dock");
  const apps = dock.locator("[data-id]");
  const drawer = page.getByRole("region", { name: "All apps", exact: true });

  await test.step("Remote focus colours the selected logo and changes the artwork", async () => {
    await expect(apps.first()).toBeFocused();
    await expect(apps.first().locator("img")).toBeVisible();
    await expect(drawer).toHaveCount(0);
    await expect(page.locator('[data-lounge-scene="alpine"]')).toHaveAttribute("data-active", "true");
    await page.keyboard.press("ArrowRight");
    await expect(apps.nth(1)).toBeFocused();
    await expect(page.locator('[data-lounge-scene="dusk"]')).toHaveAttribute("data-active", "true");
    await expect(apps.nth(1).locator("img").locator("..")).toHaveCSS("filter", "grayscale(0)");
    await page.keyboard.press("Enter");
    await expect(page.locator("#toast")).toContainText("Would open Netflix");
  });

  await test.step("The drawer launches apps and Back restores focus to its dock button", async () => {
    await dock.getByRole("button", { name: "All apps", exact: true }).click();
    await expect(drawer).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#grid > [data-id]").first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#toast")).toContainText("Would open");
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(dock.getByRole("button", { name: "All apps", exact: true })).toBeFocused();
  });

  await test.step("The dock browser launches Samsung's browser without duplicating a favourite", async () => {
    await dock.getByRole("button", { name: "Browser", exact: true }).click();
    await expect(page.locator("#toast")).toContainText("Would open Browser");
    await page.evaluate(() =>
      AeroTizen.settings.update({ home: [...AeroTizen.settings.getSnapshot().home, "org.tizen.browser"] }),
    );
    await expect(dock.getByRole("button", { name: "Browser", exact: true })).toHaveCount(1);
    await expect(dock.locator('[data-id="org.tizen.browser"]')).toBeVisible();
    await page.evaluate(() =>
      AeroTizen.settings.update({
        home: AeroTizen.settings.getSnapshot().home.filter((id) => id !== "org.tizen.browser"),
      }),
    );
    await expect(dock.getByRole("button", { name: "Browser", exact: true })).toHaveCount(1);
    await dock.getByRole("button", { name: "All apps", exact: true }).click();
    await page.keyboard.press("Escape");
  });

  await test.step("The gaming shortcut uses HDMI 2 and settings restores dock focus", async () => {
    await page.evaluate(() => {
      window.loungeSources = [];
      AeroTizen.inputs.show = (source) => window.loungeSources.push({ type: source.type, number: source.number });
    });
    await page.keyboard.press("ArrowLeft");
    await expect(dock.getByRole("button", { name: "Play on HDMI 2" })).toBeFocused();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => window.loungeSources)).toEqual([{ type: "HDMI", number: 2 }]);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.locator("#editor")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dock.getByRole("button", { name: "Play on HDMI 2" })).toBeFocused();
    await page.reload();
    await expect(page.locator("[data-home]")).toHaveAttribute("data-layout", "lounge");
    expect(errors).toEqual([]);
  });

  await test.step("Merced weather fits beside Home, shows real forecast fields, and hides cleanly", async () => {
    const requests = [];
    await page.route("https://api.open-meteo.com/**", (route) => {
      const url = new URL(route.request().url());
      requests.push({ latitude: url.searchParams.get("latitude"), unit: url.searchParams.get("temperature_unit") });
      const next = Math.ceil(Date.now() / 3600000) * 3600000;
      return route.fulfill({
        json: {
          current: { temperature_2m: 58, weather_code: 0, is_day: 1 },
          hourly: {
            time: Array.from({ length: 8 }, (_, index) => new Date(next + index * 3600000).toISOString()),
            temperature_2m: [57, 56, 55, 54, 53, 52, 51, 50],
            weather_code: [0, 1, 2, 3, 3, 3, 3, 3],
            is_day: [1, 1, 0, 0, 0, 0, 0, 0],
          },
          daily: {
            sunrise: [new Date(next - 8 * 3600000).toISOString()],
            sunset: [new Date(next + 90 * 60000).toISOString()],
          },
        },
      });
    });
    await page.evaluate(() => AeroTizen.settings.update({ showWeather: true }));
    const weather = page.getByRole("region", { name: "Merced weather" });
    await expect(weather.locator("[data-weather-temperature]")).toHaveText("58\u00b0F");
    await expect(weather.locator("[data-weather-slot]")).toHaveCount(6);
    await expect(weather.locator('[data-weather-slot="sunset"]')).toContainText("Sunset");
    expect(requests[0]).toEqual({ latitude: "37.30216", unit: "fahrenheit" });
    const weatherBounds = await weather.boundingBox();
    const homeBounds = await page.getByRole("button", { name: "Samsung Home", exact: true }).boundingBox();
    expect(weatherBounds.x + weatherBounds.width).toBeLessThan(homeBounds.x);
    await dock.getByRole("button", { name: "All apps", exact: true }).click();
    const drawerBounds = await drawer.boundingBox();
    expect(weatherBounds.y + weatherBounds.height).toBeLessThan(drawerBounds.y);
    await page.keyboard.press("Escape");
    await page.route("https://api.open-meteo.com/**", (route) => route.fulfill({ json: {} }));
    await page.evaluate(() =>
      AeroTizen.settings.update({ weatherLocation: { name: "Unavailable location", latitude: 0, longitude: 0 } }),
    );
    await expect(page.locator("[data-weather-temperature]")).toHaveText("--\u00b0F");
    await expect(page.locator("[data-weather-hours]")).toHaveCount(0);
    await page.evaluate(() => AeroTizen.settings.update({ showWeather: false }));
    await expect(page.locator("[data-weather-card]")).toBeHidden();
    expect(errors).toEqual([]);
  });
});

test("Lounge keeps utility controls reachable with a full or empty dock", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => AeroTizen.apps?.getSnapshot().ready);
  const dock = page.locator("#lounge-dock");
  await test.step("An overflowing dock reveals the game and drawer shortcuts", async () => {
    await page.evaluate(() =>
      AeroTizen.settings.update({
        home: [
          "demo0",
          ...AeroTizen.apps
            .getSnapshot()
            .all.filter((app) => app.id !== "demo0")
            .map((app) => app.id),
        ],
      }),
    );
    await expect(dock.locator("[data-id]").first()).toBeFocused();
    const count = await dock.locator("[data-id]").count();
    for (let index = 0; index < count; index++) await page.keyboard.press("ArrowRight");
    await expect(dock.getByRole("button", { name: "Play on HDMI 2" })).toBeFocused();
    await expect(dock.getByRole("button", { name: "Play on HDMI 2" })).toBeInViewport({ ratio: 0.95 });
    await page.keyboard.press("ArrowRight");
    await expect(dock.getByRole("button", { name: "All apps", exact: true })).toBeInViewport({ ratio: 0.95 });
  });
  await test.step("An empty dock still opens the drawer and respects reduced motion", async () => {
    await page.evaluate(() => AeroTizen.settings.update({ home: [], performanceMode: true }));
    await expect(dock.locator("[data-id]")).toHaveCount(0);
    await expect(dock.getByRole("button", { name: "All apps", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("region", { name: "All apps", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "All apps", exact: true })).toHaveCSS("animation-duration", "0s");
    const count = await page.locator("#grid > [data-id]").count();
    for (let index = 0; index < count; index++) await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("button", { name: "Back to top" })).toBeFocused();
    await expect(page.getByRole("button", { name: "Back to top" })).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: /Add apps/ })).toBeFocused();
  });
});
