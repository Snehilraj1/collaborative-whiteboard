from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
# variables 
rooms = {}


async def broadcast(message: dict, sender: WebSocket, roomid: str):
    disconnected = []
    for conn in rooms[roomid]["active_connections"]:
        if conn is sender:
            continue
        try:
            await conn.send_json(message)
        except Exception:
            disconnected.append(conn)
 
    for conn in disconnected:
        if conn in rooms[roomid]["active_connections"]:
            rooms[roomid]["active_connections"].remove(conn)


@app.websocket("/ws/{roomid}")
async def websocket_endpoint(websocket: WebSocket, roomid: str):
    await websocket.accept()
    if roomid in rooms:
        rooms[roomid]["active_connections"].append(websocket)
    else:
        rooms[roomid] = {"active_connections" : [websocket], "board_shapes" : []}
            
    await websocket.send_json({"type": "init", "shapes": rooms[roomid]["board_shapes"]})
    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type == "stroke_start":
                rooms[roomid]["board_shapes"].append(data["shape"])
            elif msg_type == "stroke_points":
                stroke_id = data["id"]
                points = data["points"]
                for shape in reversed(rooms[roomid]["board_shapes"]):
                    if shape["id"] == stroke_id:
                        shape["points"].extend(points)
                        break

            elif msg_type == "add_shape":
                rooms[roomid]["board_shapes"].append(data["shape"])
            elif msg_type == "clear":
                rooms[roomid]["board_shapes"].clear()
            elif msg_type == "undo":
                shapes = rooms[roomid]["board_shapes"]
                for shape in reversed(shapes):
                    if shape["id"] == data.get("removed_id"):
                        shapes.remove(shape)
                        break

            else:
                continue

            await broadcast(data, websocket, roomid)
    except WebSocketDisconnect:
        if websocket in rooms[roomid]["active_connections"]:
            rooms[roomid]["active_connections"].remove(websocket)
        if not rooms[roomid]["active_connections"]:
            del rooms[roomid]