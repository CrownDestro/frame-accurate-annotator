import pytest

BOX = {"frame_index": 0, "label": "boat", "x": 1, "y": 1, "w": 10, "h": 10}


# These are checked before the video is looked up, so no video is needed.
@pytest.mark.parametrize("change, expected", [
    ({"w": 0}, "'w' is not valid. Input should be greater than 0."),
    ({"x": -1}, "'x' is not valid. Input should be greater than or equal to 0."),
    ({"x": "left"}, "'x' is not valid. Input should be a valid number"),
    ({"label": " "}, "'label' is not valid."),
])
def test_bad_value_names_the_field(client, change, expected):
    response = client.post("/videos/1/boxes", json={**BOX, **change})
    assert response.status_code == 422
    assert response.json()["detail"].startswith(expected)


def test_missing_values_are_named(client):
    assert client.post("/videos").json() == {"detail": "'file' is missing."}
    without_label = {name: value for name, value in BOX.items() if name != "label"}
    response = client.post("/videos/1/boxes", json=without_label)
    assert response.json() == {"detail": "'label' is missing."}


def test_broken_json_and_bad_video_id(client):
    headers = {"Content-Type": "application/json"}
    response = client.post("/videos/1/boxes", content="{broken", headers=headers)
    assert (response.status_code, response.json()["detail"]) == (422, "The request body is not valid JSON.")
    response = client.get("/videos/abc")
    assert response.status_code == 422
    assert response.json()["detail"].startswith("'video_id' is not valid.")


def test_empty_file_gets_its_own_message(client):
    response = client.post("/videos", files={"file": ("empty.mp4", b"")})
    assert response.status_code == 400
    assert "The file is empty" in response.json()["detail"]


def test_box_outside_the_picture_says_how_big_the_picture_is(client):
    with open("/samples/ferry_demo.mp4", "rb") as file:
        video_id = client.post("/videos", files={"file": file}).json()["id"]
    response = client.post(f"/videos/{video_id}/boxes", json={**BOX, "x": 1275})
    assert response.status_code == 422
    assert "1280 x 720" in response.json()["detail"]
