"""Product videos next to the photos: upload, limits, saving on the item, customer page, clean-up."""

from app.catalog import videos
from app.models import Role
from tests.test_city_map_saved import _shops
from tests.test_my_shop import cats  # noqa: F401  (fixture)
from tests.test_reels import clips  # noqa: F401  (fixture)


def _upload(client, path):
    with path.open("rb") as f:
        return client.post("/api/merchant/catalog/videos", files={"file": (path.name, f, "video/mp4")})


def test_video_upload_save_show_and_delete(client, make_user, login, cats, clips):  # noqa: F811
    keeper, other = _shops(make_user, login, cats, [("Kurti House", 23.03, 72.517), ("Other", 23.04, 72.52)])
    res = _upload(keeper, clips["short"])
    assert res.status_code == 201, res.text
    url = res.json()["url"]
    name = url.rsplit("/", 1)[1]
    part = client.get(url, headers={"Range": "bytes=0-99"})
    assert part.status_code == 206 and part.headers["content-type"] == "video/mp4"
    assert client.get(url.replace(".mp4", ".jpg")).headers["content-type"] == "image/jpeg"

    item = keeper.post("/api/merchant/catalog", json={"name": "Kurti", "price": 499, "video_urls": [url, url]}).json()
    assert item["video_urls"] == [url] and item["image_url"] is None
    # An older client that doesn't send video_urls keeps them.
    path = f"/api/merchant/catalog/{item['id']}"
    assert keeper.patch(path, json={"name": "Kurti 2"}).json()["video_urls"] == [url]

    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    assert client.get(f"/api/customer/items/{item['id']}").json()["video_urls"] == [url]

    # Another shop naming the same file and deleting its item can't remove ours.
    copy = other.post("/api/merchant/catalog", json={"name": "Copy", "price": 1, "video_urls": [url]}).json()
    other.delete(f"/api/merchant/catalog/{copy['id']}")
    assert videos.video_path(name) is not None

    assert keeper.patch(path, json={"video_urls": []}).json()["video_urls"] == []
    assert videos.video_path(name) is None and videos.video_path(name.replace(".mp4", ".jpg")) is None


def test_bad_videos_are_refused(client, make_user, login, cats, clips):  # noqa: F811
    keeper, = _shops(make_user, login, cats, [("Kurti House", 23.03, 72.517)])
    assert _upload(keeper, clips["fake"]).status_code == 415
    long = _upload(keeper, clips["long"])
    assert long.status_code == 422 and "60 seconds" in long.json()["detail"]
    own = [f"/api/catalog-videos/{n:032x}.mp4" for n in range(4)]
    for bad in (["https://example.com/a.mp4"], ["/api/catalog-videos/../x.mp4"], own):
        body = {"name": "Kurti", "price": 499, "video_urls": bad}
        assert keeper.post("/api/merchant/catalog", json=body).status_code == 422
    make_user(Role.CUSTOMER, "c@example.com")
    login(client, "c@example.com")
    assert _upload(client, clips["short"]).status_code == 403
