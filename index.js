const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");
require("dotenv").config();
const serviceAccount = require("./serviceKey.json");

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const uri = `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@cluster0.u1z8wkz.mongodb.net/?appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const verifyToken = async (req, res, next) => {
  const authorization = req.headers.authorization;

  if (!authorization) {
    res.status(401).send({
      message: "unauthorized access: token not found",
    });
  }

  const token = authorization.split(" ")[1];

  try {
    await admin.auth().verifyIdToken(token);
    next();
  } catch (error) {
    res.status(401).send({
      message: "unauthorized access",
    });
  }
};

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();

    const db = client.db("model-db");
    const modelCollection = db.collection("model-collection");
    const downloadCollection = db.collection("downloads");

    app.get("/models", async (req, res) => {
      const result = await modelCollection.find().toArray();
      res.send(result);
    });

    app.get("/latest-models", async (req, res) => {
      const result = await modelCollection
        .find()
        .sort({ created_at: -1 })
        .limit(6)
        .toArray();
      res.send(result);
    });

    app.get("/models/:id", verifyToken, async (req, res) => {
      const { id } = req.params;
      // const objectid = new objectId(id);
      const result = await modelCollection.findOne({ _id: new ObjectId(id) });

      res.send(result);
    });

    app.get("/my-models", verifyToken, async (req, res) => {
      const email = req.query.email;
      const result = await modelCollection
        .find({ created_by: email })
        .toArray();
      res.send(result);
    });

    app.post("/my-downloads/:id", async (req, res) => {
      const data = req.body;
      const result = await downloadCollection.insertOne(data);
      const { id } = req.params;
      const filter = { _id: new ObjectId(id) };
      const update = {
        $inc: {
          downloads: 1,
        },
      };
      const downloadCount = await modelCollection.updateOne(filter, update);
      res.send({ result, downloadCount });
    });

    // app.get("/my-downloads",verifyToken, async (req, res) => {
    //   const email = req.query.email;
    //   const result = await downloadCollection
    //     .find({ downloaded_by: email })
    //     .toArray();
    //   res.send(result);
    // });

    app.get("/my-downloads", verifyToken, async (req, res) => {
      // const email = req.query.email;
      const result = await downloadCollection.find().toArray();
      res.send(result);
    });

    app.post("/models", async (req, res) => {
      const data = req.body;

      const result = await modelCollection.insertOne(data);
      res.send(result);
    });

    app.put("/models/:id", async (req, res) => {
      const { id } = req.params;
      const data = req.body;
      const filter = { _id: new ObjectId(id) };
      const update = {
        $set: data,
      };
      const result = await modelCollection.updateOne(filter, update);
      res.send(result);
    });

    app.delete("/models/:id", async (req, res) => {
      const { id } = req.params;
      const filter = { _id: new ObjectId(id) };
      const result = await modelCollection.deleteOne(filter);
      res.send(result);
    });

    app.get("/search", async (req, res) => {
      const searchText = req.query.search;
      const result = await modelCollection
        .find({ name: { $regex: searchText, $options: "i" } })
        .toArray();
      res.send(result);
    });

    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Server is running now!");
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
