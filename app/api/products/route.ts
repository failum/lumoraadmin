import { NextRequest, NextResponse } from "next/server";
import { connectToDB } from "@/lib/mongoDB";
import Product from "@/lib/models/Product";
import Collection from "@/lib/models/Collection";

// Handle POST request for creating a new product
// Handle POST request for creating a new product
export const POST = async (req: NextRequest) => {
  try {
    await connectToDB();

    const {
      title,
      description,
      media,
      category,
      collections,
      tags,
      sizes,
      colors,
      price,
      expense,
      quantity,
      datasheet,
    } = await req.json();

    // ✅ Log incoming collection IDs
    console.log("📦 Received collections payload:", collections);

    // ✅ Validate required fields
    const missingFields = [];
    if (!title) missingFields.push("title");
    if (!description) missingFields.push("description");
    if (!media || media.length === 0) missingFields.push("media");
    if (!category) missingFields.push("category");
    if (!price && price !== 0) missingFields.push("price");
    if (!expense && expense !== 0) missingFields.push("expense");
    if (quantity === undefined || quantity === null) missingFields.push("quantity");

    if (missingFields.length > 0) {
      console.log("❌ Missing fields:", missingFields);
      return new NextResponse(`Missing required fields: ${missingFields.join(", ")}`, {
        status: 400,
      });
    }

    // ✅ Validate that all collection IDs exist
    const validCollections = [];
    if (collections && collections.length > 0) {
      for (const collectionId of collections) {
        const collection = await Collection.findById(collectionId);
        if (collection) {
          validCollections.push(collectionId);
          console.log(`✅ Found valid collection: ${collectionId} - ${collection.title}`);
        } else {
          console.warn(`⚠️ Collection not found: ${collectionId}`);
        }
      }
    }

    // ✅ Create the product with valid collections
    const newProduct = await Product.create({
      title,
      description,
      media,
      category,
      collections: validCollections, // Use only valid collections
      tags,
      sizes,
      colors,
      price,
      expense,
      quantity,
      datasheet,
    });

    await newProduct.save();

    // ✅ Update collections cleanly (no duplicates)
    if (validCollections.length > 0) {
      for (const collectionId of validCollections) {
        await Collection.findByIdAndUpdate(
          collectionId,
          { $addToSet: { products: newProduct._id } }, // ✅ prevents duplicates
          { new: true }
        );
        console.log(`✅ Added product ${newProduct._id} to collection ${collectionId}`);
      }
    }

    // ✅ Populate the collections in the response
    const populatedProduct = await Product.findById(newProduct._id)
      .populate({ path: "collections", model: Collection });

    return NextResponse.json(populatedProduct, { status: 200 });
  } catch (err) {
    console.log("[products_POST]", err);
    return new NextResponse("Internal Error", { status: 500 });
  }
};

// Handle GET request to fetch all products
export const GET = async (req: NextRequest) => {
  try {
    await connectToDB();

    const products = await Product.find()
      .sort({ createdAt: "desc" })
      .select(
        "title description media category collections tags sizes colors price expense quantity datasheet"
      )
      .populate({ path: "collections", model: Collection });

    return NextResponse.json(products, { status: 200 });
  } catch (err) {
    console.log("[products_GET]", err);
    return new NextResponse("Internal Error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";
