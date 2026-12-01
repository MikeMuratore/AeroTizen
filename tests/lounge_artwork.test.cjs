const assert = require("node:assert/strict");
const { test } = require("node:test");
const { loadTypeScript } = require("./helpers/load_typescript.cjs");

const { artworkProvider, interleaveShows, select4KBackdrop } = loadTypeScript("launcher/src/services/loungeArtwork.ts");
const { createLoungeArtworkService } = loadTypeScript("launcher/src/services/createLoungeArtworkService.ts");
const backdrop = (file, width = 3840, height = 2160) => ({
  file_path: "/" + file + ".jpg",
  width,
  height,
  iso_639_1: null,
  vote_average: 5,
});
const drain = () => new Promise((resolve) => setImmediate(resolve));

test("Artwork matches streaming providers, interleaves unique new/popular shows, and rejects sub-4K or portrait art", () => {
  assert.equal(artworkProvider({ id: "demo1", name: "Netflix" }).key, "netflix");
  assert.equal(artworkProvider({ id: "demo0", name: "YouTube" }), undefined);
  assert.deepEqual(interleaveShows([{ id: 1 }, { id: 3 }], [{ id: 2 }, { id: 1 }]), [{ id: 1 }, { id: 2 }, { id: 3 }]);
  const images = [backdrop("small", 1920, 1080), backdrop("portrait", 4000, 6000), backdrop("good")];
  assert.equal(select4KBackdrop(Object.freeze(images)).file_path, "/good.jpg");
  assert.equal(select4KBackdrop(images.slice(0, 2)), undefined);
});

const harness = (context, token = "test-token", wallpapers = []) => {
  context.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.UTC(2026, 10, 30) });
  const requests = [];
  const images = [];
  const service = createLoungeArtworkService({
    fallback: "photo.jpg",
    wallpapers,
    token,
    createRequest() {
      const xhr = {
        open(method, url) {
          this.url = url;
          this.method = method;
        },
        setRequestHeader(name, value) {
          this.header = [name, value];
        },
        send() {
          requests.push(this);
        },
        abort() {
          this.aborted = true;
          this.onabort?.();
        },
        reply(value, status = 200) {
          this.status = status;
          this.responseText = JSON.stringify(value);
          this.onload();
        },
      };
      return xhr;
    },
    createImage() {
      const image = { naturalWidth: 3840, naturalHeight: 2160 };
      images.push(image);
      return image;
    },
  });
  context.after(() => service.dispose());
  return { service, requests, images, tick: (ms) => context.mock.timers.tick(ms) };
};

test("Artwork delays focus requests, authenticates privately, validates loaded dimensions, caches and rotates without duplicate requests", async (context) => {
  const { service, requests, images, tick } = harness(context);
  service.select({ id: "netflix", name: "Netflix" });
  tick(1500);
  service.select({ id: "disney", name: "Disney+" });
  tick(1500);
  assert.equal(requests.length, 0);
  service.select({ id: "netflix", name: "Netflix" });
  tick(1999);
  assert.equal(requests.length, 0);
  tick(1);
  assert.deepEqual(requests[0].header, ["Authorization", "Bearer test-token"]);
  assert.ok(!requests[0].url.includes("test-token"));
  requests[0].reply({ results: [{ provider_id: 8, provider_name: "Netflix" }] });
  await drain();
  assert.ok(requests[1].url.includes("watch_region=US"));
  assert.ok(requests[1].url.includes("first_air_date.gte=2025-11-30"));
  requests[1].reply({ results: [{ id: 1, name: "New show" }] });
  requests[2].reply({ results: [{ id: 2, name: "Popular show" }] });
  await drain();
  requests[3].reply({ backdrops: [backdrop("new")] });
  await drain();
  requests[4].reply({ backdrops: [backdrop("popular")] });
  await drain();
  assert.equal(service.getSnapshot().source, "photo.jpg");
  images[0].onload();
  assert.equal(service.getSnapshot().title, "New show");
  tick(30000);
  images[1].onload();
  assert.equal(service.getSnapshot().title, "Popular show");
  assert.equal(service.getSnapshot().previous, "https://image.tmdb.org/t/p/original/new.jpg");
  service.select({ id: "youtube", name: "YouTube" });
  images[2].onload();
  assert.equal(service.getSnapshot().source, "photo.jpg");
  service.select({ id: "netflix", name: "Netflix" });
  tick(1999);
  assert.equal(images.length, 3);
  assert.equal(service.getSnapshot().title, "");
  tick(1);
  assert.equal(requests.length, 5);
  images[3].naturalWidth = 1920;
  images[3].onload();
  assert.equal(service.getSnapshot().source, "photo.jpg");
  service.select({ id: "youtube", name: "YouTube" });
  service.select({ id: "netflix", name: "Netflix" });
  tick(2000);
  const staleLoad = images[4].onload;
  service.select({ id: "youtube", name: "YouTube" });
  assert.equal(images[4].onload, null);
  service.select({ id: "netflix", name: "Netflix" });
  tick(2000);
  staleLoad();
  tick(8000);
  assert.equal(images[5].onload, null);
  assert.equal(service.getSnapshot().source, "photo.jpg");
});

test("Artwork cancels stale lookups; missing credentials and failed requests keep the photo", async (context) => {
  const { service, requests, tick } = harness(context);
  service.select({ id: "netflix", name: "Netflix" });
  tick(2000);
  service.select({ id: "disney", name: "Disney+" });
  assert.equal(requests[0].aborted, true);
  tick(2000);
  requests[1].reply({}, 401);
  await drain();
  assert.equal(service.getSnapshot().source, "photo.jpg");
  service.dispose();
  tick(60000);
  assert.equal(requests.length, 2);
  const noToken = createLoungeArtworkService({
    fallback: "photo.jpg",
    token: "",
    createRequest: () => assert.fail("No request without a token"),
  });
  noToken.select({ id: "netflix", name: "Netflix" });
  tick(60000);
  assert.equal(noToken.getSnapshot().source, "photo.jpg");
  noToken.dispose();
});

test("Apple Music waits two seconds and cycles two artist photos every ten seconds without titles or API credentials", (context) => {
  const { service, requests, images, tick } = harness(context, "");
  service.select({ id: "music", name: "Apple Music" });
  tick(1999);
  assert.equal(images.length, 0);
  assert.equal(service.getSnapshot().source, "photo.jpg");
  tick(1);
  const artists = [
    { file: "bad-bunny.jpg", width: 2752, height: 1536 },
    { file: "rosalia.jpg", width: 2752, height: 1536 },
  ];
  for (const [index, artist] of artists.entries()) {
    images[index].naturalWidth = artist.width;
    images[index].naturalHeight = artist.height;
    images[index].onload();
    assert.equal(service.getSnapshot().source, "assets/lounge/artists/" + artist.file);
    assert.equal(service.getSnapshot().title, "");
    tick(9999);
    assert.equal(images.length, index + 1);
    tick(1);
  }
  assert.equal(images[2].src, "assets/lounge/artists/bad-bunny.jpg");
  service.select({ id: "youtube", name: "YouTube" });
  assert.equal(images[2].onload, null);
  images[3].onload();
  assert.equal(service.getSnapshot().source, "photo.jpg");
  assert.equal(requests.length, 0);
});

test("Personal wallpapers rotate every thirty seconds, pause for previews, skip failed images and stop on disposal", (context) => {
  const wallpapers = ["photo.jpg", "kawai.jpg", "puerto-rico.jpg", "san-francisco.jpg"].map((source) => ({
    kind: "wallpaper",
    source,
    title: "",
    width: 2752,
    height: 1536,
  }));
  const { service, requests, images, tick } = harness(context, "", wallpapers);
  tick(29999);
  assert.equal(images.length, 0);
  tick(1);
  for (const [index, source] of ["kawai.jpg", "puerto-rico.jpg", "san-francisco.jpg", "photo.jpg"].entries()) {
    assert.equal(images[index].src, source);
    images[index].onload();
    assert.equal(service.getSnapshot().source, source);
    assert.equal(service.getSnapshot().title, "");
    if (index < 3) tick(30000);
  }
  service.select({ id: "music", name: "Apple Music" });
  tick(2000);
  images[4].onload();
  assert.equal(service.getSnapshot().source, "assets/lounge/artists/bad-bunny.jpg");
  service.select({ id: "youtube", name: "YouTube" });
  images[5].onload();
  assert.equal(service.getSnapshot().source, "photo.jpg");
  tick(30000);
  assert.equal(images[6].src, "kawai.jpg");
  images[6].onerror();
  tick(30000);
  assert.equal(images[7].src, "puerto-rico.jpg");
  service.dispose();
  assert.equal(images[7].onload, null);
  tick(60000);
  assert.equal(images.length, 8);
  assert.equal(requests.length, 0);
});
