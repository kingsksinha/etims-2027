import json
import sys

import fakeredis

database = fakeredis.FakeRedis(decode_responses=True)
for line in sys.stdin:
    try:
        result = database.execute_command(*json.loads(line))
        print(json.dumps({"result": result}), flush=True)
    except Exception as error:
        print(json.dumps({"error": str(error)}), flush=True)
