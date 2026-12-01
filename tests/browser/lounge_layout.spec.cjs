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
          home: ["demo0", "demo8", "demo1", "demo3", "demo6", "demo2"],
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
  const menu = page.getByRole("navigation", { name: "Inputs and shortcuts" });
  const apps = dock.locator("[data-id]");
  const drawer = page.getByRole("region", { name: "All apps", exact: true });

  await test.step("Remote focus colours the selected logo and changes the artwork", async () => {
    await expect(dock.locator('[data-id="demo8"]')).toHaveCount(0);
    await expect(apps.first()).toBeFocused();
    await expect(apps.first().locator("img")).toBeVisible();
    await expect(apps.first().locator("img")).toHaveAttribute("src", "assets/lounge/logos/youtube.svg");
    await expect(dock.locator('[data-id="demo1"] img')).toHaveAttribute("src", "assets/lounge/logos/netflix.svg");
    await expect(drawer).toHaveCount(0);
    await expect(page.locator("[data-lounge-backdrop] img").last()).toHaveAttribute(
      "src",
      "assets/lounge/wallpaper.jpg",
    );
    await page.keyboard.press("ArrowRight");
    await expect(apps.nth(1)).toBeFocused();

    await expect(apps.nth(1).locator("img").locator("..")).toHaveCSS("filter", "grayscale(0)");
    await page.keyboard.press("Enter");
    await expect(page.locator("#toast")).toContainText("Would open Netflix");
  });

  await test.step("The lower menu sits below the app dock and Back restores the drawer shortcut", async () => {
    await expect(dock.getByRole("button", { name: "All apps", exact: true })).toHaveCount(0);
    await expect(dock.getByRole("button", { name: "Play on HDMI 2" })).toHaveCount(0);
    const dockBounds = await dock.boundingBox();
    const menuBounds = await menu.boundingBox();
    expect(menuBounds.y).toBeGreaterThan(dockBounds.y + dockBounds.height);
    await expect(menu).not.toBeInViewport();
    await page.mouse.move(1000, 600);
    await page.mouse.wheel(0, 400);
    await expect(menu).toBeInViewport({ ratio: 1 });
    await page.mouse.wheel(0, -400);
    await expect(menu).not.toBeInViewport();
    await page.keyboard.press("ArrowDown");
    await expect(menu).toBeInViewport({ ratio: 1 });
    await menu.getByRole("button", { name: "All apps", exact: true }).click();
    await expect(drawer).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#grid > [data-id]").first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#toast")).toContainText("Would open");
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(menu.getByRole("button", { name: "All apps", exact: true })).toBeFocused();
  });

  await test.step("Apple Music sits between Stremio and Browser, and both shortcuts launch", async () => {
    await expect(dock.locator('[data-id="demo2"] + [data-id="demo25"]')).toBeVisible();
    await dock.getByRole("button", { name: "Apple Music", exact: true }).click();
    await expect(page.locator("#toast")).toContainText("Would open Apple Music");
    await page.keyboard.press("ArrowRight");
    await expect(dock.getByRole("button", { name: "Browser", exact: true })).toBeFocused();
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
    await menu.getByRole("button", { name: "All apps", exact: true }).click();
    await page.keyboard.press("Escape");
  });

  await test.step("The gaming shortcut uses HDMI 2 and settings restores menu focus", async () => {
    await page.evaluate(() => {
      window.loungeSources = [];
      AeroTizen.inputs.show = (source) => window.loungeSources.push({ type: source.type, number: source.number });
    });
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(menu.getByRole("button", { name: "Play on HDMI 2" })).toBeFocused();
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => window.loungeSources)).toEqual([{ type: "HDMI", number: 2 }]);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.locator("#editor")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu.getByRole("button", { name: "Play on HDMI 2" })).toBeFocused();
    await page.reload();
    await expect(page.locator("[data-home]")).toHaveAttribute("data-layout", "lounge");
    expect(errors).toEqual([]);
  });

  await test.step("Compact Merced weather opens a modal forecast and ignores a saved Hanford location", async () => {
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

    await page.evaluate(() =>
      AeroTizen.settings.update({
        showWeather: true,
        weatherLocation: { name: "Hanford", latitude: 36.3, longitude: -119.6, country_code: "US" },
      }),
    );
    const weather = page.getByRole("button", { name: "Merced weather", exact: true });
    const forecast = page.getByRole("dialog", { name: "Forecast for Merced" });
    await expect(weather.locator("[data-weather-temperature]")).toHaveText("58\u00b0F");
    await expect(forecast).toHaveCount(0);
    await expect(page.locator("[data-weather-hours]")).toHaveCount(0);
    expect(requests[0]).toEqual({ latitude: "37.30216", unit: "fahrenheit" });
    const weatherBounds = await weather.boundingBox();
    const home = page.getByRole("button", { name: "Samsung Home", exact: true });
    const homeBounds = await home.boundingBox();
    expect(weatherBounds.x + weatherBounds.width).toBeLessThan(homeBounds.x);
    expect(weatherBounds.height).toBe(homeBounds.height);
    expect(await weather.evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(
      await home.evaluate((node) => getComputedStyle(node).backgroundColor),
    );
    await weather.click();
    await expect(forecast).toBeVisible();
    await expect(forecast.locator("[data-weather-slot]")).toHaveCount(6);
    await expect(forecast.locator('[data-weather-slot="sunset"]')).toContainText("Sunset");
    await expect(page.getByRole("button", { name: "Close forecast" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("button", { name: "Close forecast" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(forecast).toHaveCount(0);
    await expect(weather).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(forecast).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(forecast).toHaveCount(0);
    await expect(weather).toBeFocused();
    await weather.click();
    await page.mouse.click(30, 400);
    await expect(forecast).toHaveCount(0);
    await expect(weather).toBeFocused();
    await menu.getByRole("button", { name: "All apps", exact: true }).click();
    const drawerBounds = await drawer.boundingBox();
    expect(weatherBounds.y + weatherBounds.height).toBeLessThan(drawerBounds.y);
    await weather.click();
    await expect(forecast).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("button", { name: "Close app drawer", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await page.route("https://api.open-meteo.com/**", (route) => route.fulfill({ json: {} }));
    await page.evaluate(() =>
      localStorage.setItem(
        "aerotizen.weather.v2",
        JSON.stringify({ temp: 77, code: 0, city: "Hanford", unit: "F", source: "auto", at: Date.now() }),
      ),
    );
    await page.reload();
    await expect(weather.locator("[data-weather-temperature]")).toHaveText("--\u00b0F");
    await weather.click();
    await expect(forecast).toContainText("Hourly forecast unavailable");
    await expect(page.locator("[data-weather-hours]")).toHaveCount(0);
    await page.evaluate(() => AeroTizen.settings.update({ showWeather: false }));
    await expect(weather).toHaveCount(0);
    await expect(forecast).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test("Lounge reaches the lower menu from full and empty app docks", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => AeroTizen.apps?.getSnapshot().ready);
  const dock = page.locator("#lounge-dock");
  const menu = page.getByRole("navigation", { name: "Inputs and shortcuts" });
  await test.step("An overflowing dock scrolls apps and Down reaches the separate menu", async () => {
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
    for (let index = 0; index < count - 1; index++) await page.keyboard.press("ArrowRight");
    await expect(dock.locator("[data-id]").last()).toBeFocused();
    await expect(dock.locator("[data-id]").last()).toBeInViewport({ ratio: 0.95 });
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("button", { name: "Open Samsung Home" })).toBeFocused();
    await expect(menu).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("ArrowUp");
    await expect(dock.locator('[data-focused="true"]')).toHaveCount(1);
    await expect(dock.locator('[data-focused="true"]')).toBeInViewport({ ratio: 0.95 });
    await expect(menu).not.toBeInViewport();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("button", { name: "Open Samsung Home" })).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(menu.getByRole("button", { name: "Home settings" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#editor")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu.getByRole("button", { name: "Home settings" })).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(menu.getByRole("button", { name: "All apps", exact: true })).toBeFocused();
  });
  await test.step("An empty dock still opens the drawer and respects reduced motion", async () => {
    await page.evaluate(() => AeroTizen.settings.update({ home: [], performanceMode: true }));
    await expect(dock.locator("[data-id]")).toHaveCount(0);
    await expect(menu.getByRole("button", { name: "All apps", exact: true })).toBeFocused();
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
