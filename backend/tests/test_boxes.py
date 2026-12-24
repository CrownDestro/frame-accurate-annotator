import pytest

BOX = {"frame_index": 599, "label": "boat", "x": 10.5, "y": 20, "w": 100, "h": 50}


@pytest.fixture(scope="module")
def url(client):
    """The boxes address of a 600-frame, 1280 x 720 video."""
    with open("/samples/cfr_2997.mp4", "rb") as file:
        video_id = client.post("/videos", files={"file": file}).json()["id"]
    return f"/videos/{video_id}/boxes"


@pytest.fixture
def box(client, url):
    return client.post(url, json=BOX).json()


def test_box_is_saved_unchanged_on_its_frame(client, url):
    response = client.post(url, json=BOX)
    assert response.status_code == 201
    saved = response.json()
    assert {name: saved[name] for name in BOX} == BOX
    assert saved in client.get(url, params={"frame": 599}).json()
    assert saved in client.get(url).json()
    assert client.get(url, params={"frame": 598}).json() == []


@pytest.mark.parametrize("frame", [600, -1])
def test_frame_that_does_not_exist_is_rejected(client, url, frame):
    response = client.post(url, json={**BOX, "frame_index": frame})
    assert response.status_code == 422
    assert "frames 0 to 599" in response.json()["detail"]


@pytest.mark.parametrize("change", [
    {"w": 0}, {"h": -5}, {"x": -1}, {"x": 1200}, {"y": 700}, {"label": "  "},
    {"frame_index": 10**12}, {"label": "a\u0000b"},
])
def test_bad_values_are_rejected(client, url, box, change):
    assert client.post(url, json={**BOX, **change}).status_code == 422
    assert client.patch(f"{url}/{box['id']}", json=change).status_code == 422


def test_id_can_be_in_path_query_or_body(client, url, box):
    box_id = box["id"]
    assert client.patch(f"{url}/{box_id}", json={"x": 1}).json()["x"] == 1
    assert client.patch(url, params={"box_id": box_id}, json={"x": 2}).json()["x"] == 2
    assert client.patch(url, json={"id": box_id, "x": 3}).json()["x"] == 3
    assert client.patch(url, json={"x": 4}).status_code == 422


def test_delete_accepts_all_three_forms(client, url):
    ids = [client.post(url, json=BOX).json()["id"] for _ in range(3)]
    assert client.delete(f"{url}/{ids[0]}").status_code == 204
    assert client.delete(url, params={"box_id": ids[1]}).status_code == 204
    assert client.request("DELETE", url, json={"id": ids[2]}).status_code == 204
    left = [box["id"] for box in client.get(url).json()]
    assert not set(ids) & set(left)
    assert client.delete(f"{url}/{ids[0]}").status_code == 404
    assert client.delete(url).status_code == 422


def test_patch_changes_only_what_was_sent(client, url, box):
    changed = client.patch(f"{url}/{box['id']}", json={"label": "ferry"}).json()
    assert changed == {**box, "label": "ferry", "version": 2}


def test_second_save_with_an_old_version_gets_409(client, url, box):
    address = f"{url}/{box['id']}"
    first = client.patch(address, json={"x": 100, "version": 1})
    second = client.patch(address, json={"x": 200, "version": 1})
    assert first.status_code == 200
    assert second.status_code == 409
    assert second.json()["current"] == first.json()


def test_box_of_another_video_is_404(client, box):
    assert client.patch(f"/videos/999999/boxes/{box['id']}", json={"x": 1}).status_code == 404
