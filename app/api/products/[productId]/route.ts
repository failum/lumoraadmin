import Collection from "@/lib/models/Collection";
import Product from "@/lib/models/Product";
import { connectToDB } from "@/lib/mongoDB";


import { NextRequest, NextResponse } from "next/server";

// Handle GET request to fetch a product by ID
export const GET = async (
  req: NextRequest,
  { params }: { params: { productId: string } }
) => {
  try {
    await connectToDB();

    const product = await Product.findById(params.productId).populate({
      path: "collections",
      model: Collection,
    })
    

    if (!product) {
      return new NextResponse(
        JSON.stringify({ message: "Product not found" }),
        { status: 404 }
      );
    }

    // Include datasheet URL in the response
    return new NextResponse(JSON.stringify(product), {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": `${process.env.ECOMMERCE_STORE_URL}`,
        "Access-Control-Allow-Methods": "GET",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  } catch (err) {
    console.log("[productId_GET]", err);
    return new NextResponse("Internal error", { status: 500 });
  }
};


// Handle POST request for updating a product by ID
export const POST = async (
  req: NextRequest,
  { params }: { params: { productId: string } }
) => {
  try {
    await connectToDB();

    const product = await Product.findById(params.productId);

    if (!product) {
      return new NextResponse(
        JSON.stringify({ message: "Product not found" }),
        { status: 404 }
      );
    }

    // Extract the request body fields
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

    if (!title || !description || !media || !category || !price || !expense || quantity === undefined) {
      return new NextResponse("Not enough data to update product", { status: 400 });
    }

    // Preserve the existing datasheet if none is provided
    const finalDatasheet = datasheet || product.datasheet;

    // ✅ Validate that all new collection IDs exist
    const validCollections = [];
    if (collections && collections.length > 0) {
      for (const collectionId of collections) {
        const collection = await Collection.findById(collectionId);
        if (collection) {
          validCollections.push(collectionId);
          console.log(`✅ Found valid collection: ${collectionId}`);
        } else {
          console.warn(`⚠️ Collection not found: ${collectionId}`);
        }
      }
    }

    // ✅ Identify collections to add and remove (using valid collections only)
    const currentCollections = product.collections.map((id: any) => id.toString());
    const newCollections = validCollections.map((id: any) => id.toString());

    const addedCollections = newCollections.filter(
      (collectionId: string) => !currentCollections.includes(collectionId)
    );

    const removedCollections = currentCollections.filter(
      (collectionId: string) => !newCollections.includes(collectionId)
    );

    console.log(`🔄 Collection changes for product ${product._id}:`);
    console.log(`- Current collections: ${currentCollections}`);
    console.log(`- New collections: ${newCollections}`);
    console.log(`- Added: ${addedCollections}`);
    console.log(`- Removed: ${removedCollections}`);

    // ✅ Update collections - add product to new collections
    if (addedCollections.length > 0) {
      await Promise.all(
        addedCollections.map((collectionId: string) =>
          Collection.findByIdAndUpdate(
            collectionId,
            { $addToSet: { products: product._id } },
            { new: true }
          )
        )
      );
      console.log(`✅ Added product to collections: ${addedCollections}`);
    }

    // ✅ Update collections - remove product from old collections
    if (removedCollections.length > 0) {
      await Promise.all(
        removedCollections.map((collectionId: string) =>
          Collection.findByIdAndUpdate(
            collectionId,
            { $pull: { products: product._id } },
            { new: true }
          )
        )
      );
      console.log(`✅ Removed product from collections: ${removedCollections}`);
    }

    // ✅ CRITICAL FIX: Even if no collections changed, ensure the product exists in all current collections
    // This handles cases where the product might be missing from collection products array
    if (addedCollections.length === 0 && removedCollections.length === 0 && validCollections.length > 0) {
      console.log(`🔄 No collection changes detected, ensuring product exists in all collections...`);
      await Promise.all(
        validCollections.map((collectionId: string) =>
          Collection.findByIdAndUpdate(
            collectionId,
            { $addToSet: { products: product._id } }, // Use addToSet to ensure existence without duplicates
            { new: true }
          )
        )
      );
      console.log(`✅ Ensured product exists in all ${validCollections.length} collections`);
    }

    // ✅ Update product with the new data (using valid collections)
    const updatedProduct = await Product.findByIdAndUpdate(
      product._id,
      {
        title,
        description,
        media,
        category,
        collections: validCollections,
        tags,
        sizes,
        colors,
        price,
        expense,
        quantity,
        datasheet: finalDatasheet,
      },
      { new: true }
    ).populate({ path: "collections", model: Collection });

    await updatedProduct.save();

    console.log(`✅ Successfully updated product: ${updatedProduct.title}`);
    console.log(`✅ New category: ${updatedProduct.category}`);
    console.log(`✅ Collections count: ${updatedProduct.collections.length}`);

    // ✅ Verify the update worked by checking collection products count
    for (const collectionId of validCollections) {
      const collection = await Collection.findById(collectionId);
      const productInCollection = collection.products.includes(product._id);
      console.log(`🔍 Verification - Collection ${collectionId}: Product exists = ${productInCollection}, Total products = ${collection.products.length}`);
    }

    return NextResponse.json(updatedProduct, { status: 200 });
  } catch (err) {
    console.log("[productId_POST]", err);
    return new NextResponse("Internal error", { status: 500 });
  }
};
// Handle DELETE request for deleting a product by ID
export const DELETE = async (
  req: NextRequest,
  { params }: { params: { productId: string } }
) => {
  try {
 

    await connectToDB();

    const product = await Product.findById(params.productId);

    if (!product) {
      return new NextResponse(
        JSON.stringify({ message: "Product not found" }),
        { status: 404 }
      );
    }

    await Product.findByIdAndDelete(product._id);

    // Update collections by removing the product
    await Promise.all(
      product.collections.map((collectionId: string) =>
        Collection.findByIdAndUpdate(collectionId, {
          $pull: { products: product._id },
        })
      )
    );

    return new NextResponse(JSON.stringify({ message: "Product deleted" }), {
      status: 200,
    });
  } catch (err) {
    console.log("[productId_DELETE]", err);
    return new NextResponse("Internal error", { status: 500 });
  }
};

export const dynamic = "force-dynamic";
