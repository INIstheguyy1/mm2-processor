interface PlateNumberResult {
  policyNumber: string;
  responseData: any;
}

interface AirtableRecord {
  id: string;
  fields: Record<string, any>;
  createdTime?: string;
}

export const validateAirtableConfig = async (config: {
  apiKey: string;
  baseId: string;
  tableName: string;
}): Promise<boolean> => {
  try {
    // Test the connection with simple query
    const response = await fetch(
      `https://api.airtable.com/v0/${config.baseId}/${config.tableName}?maxRecords=1`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
        },
      }
    );

    return response.ok;
  } catch (error) {
    console.error("Error validating Airtable config:", error);
    return false;
  }
};

export const saveResultsToAirtable = async (
  results: PlateNumberResult[]
): Promise<boolean> => {
  try {
    // Convert results to Airtable records format
    const records = results.map((result) => ({
      fields: {
        "Policy Number": result.responseData.policy_number,
        Address: result.responseData.address,
        "Chassis No": result.responseData.chassis_no,
        Color: result.responseData.color,
        DOB: result.responseData.dob,
        "Phone No": result.responseData.phone_no,
        "Engine No": result.responseData.engine_no,
        "Full Name": result.responseData.full_name,
        Gender: result.responseData.gender,
        Make: result.responseData.make,
        Model: result.responseData.model,
        Occupation: result.responseData.occupation,
        "Plate No": result.responseData.plate_no,
        State: result.responseData.state,
        Year: result.responseData.year,
      },
    }));

    const records2 = results.map((result) => ({
      fields: {
        "Phone No": result.responseData.phone_no,
      },
    }));

    const batchSize = 10;
    const batches = [];
    // const batches2 = [];

    for (let i = 0; i < records.length; i += batchSize) {
      batches.push(records.slice(i, i + batchSize));
    }

    // for (let i = 0; i < records2.length; i += batchSize) {
    //   batches2.push(records2.slice(i, i + batchSize));
    // }

    // Process each batch
    const responses = await Promise.all(
      batches.map(async (batch, index) => {
        // const batch2 = batches2[index];

        const response1 = fetch(
          `https://api.airtable.com/v0/apphqgXRuPdVP5AME/plateNumberDetails`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer patzFG0pvgLWYYzhr.08675b1674c96612fce2d011ca23e48476afe03a6c56360850db7c0815214759`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ records: batch }),
          }
        );

        // const response2 = fetch(
        //   `https://api.airtable.com/v0/apphqgXRuPdVP5AME/numbers`,
        //   {
        //     method: "POST",
        //     headers: {
        //       Authorization: `Bearer patzFG0pvgLWYYzhr.08675b1674c96612fce2d011ca23e48476afe03a6c56360850db7c0815214759`,
        //       "Content-Type": "application/json",
        //     },
        //     body: JSON.stringify({ records: batch2 }),
        //   }
        // );

        const [result1] = await Promise.all([response1]);

        if (!result1.ok) {
          const error1 = await result1.json();
          // const error2 = await result2.json();
          console.error("Airtable API error 1:", error1);
          // console.error("Airtable API error 2:", error2);
          throw new Error(`Airtable API Error: ${JSON.stringify(error1)}`);
        }

        return true;
      })
    );

    return true;
  } catch (error) {
    console.error("Error saving to Airtable:", error);
    throw error;
  }
};

export const fetchNumbersFromAirtable = async (
  maxRecords: number
): Promise<AirtableRecord[]> => {
  try {
    // Filter to only get records with "new" status
    const formula = encodeURIComponent(
      "AND({status} = 'new', NOT({Phone No} = ''))"
    );

    const response = await fetch(
      `https://api.airtable.com/v0/apphqgXRuPdVP5AME/numbers?maxRecords=${maxRecords}&filterByFormula=${formula}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer patzFG0pvgLWYYzhr.08675b1674c96612fce2d011ca23e48476afe03a6c56360850db7c0815214759`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      const error = await response.json();
      console.error("Airtable fetch error:", error);
      throw new Error(`Failed to fetch numbers: ${JSON.stringify(error)}`);
    }

    const data = await response.json();
    return data.records || [];
  } catch (error) {
    console.error("Error fetching from Airtable:", error);
    throw error;
  }
};

export const markRecordsAsProcessing = async (
  recordIds: string[]
): Promise<boolean> => {
  try {
    // Prepare records for update
    const records = recordIds.map((id) => ({
      id,
      fields: {
        status: "processing",
      },
    }));

    // Process in batches of 10 as per Airtable's limit
    const batchSize = 10;
    const batches = [];

    for (let i = 0; i < records.length; i += batchSize) {
      batches.push(records.slice(i, i + batchSize));
    }

    // Process each batch
    // await Promise.all(
    //   batches.map(async (batch) => {
    //     const response = await fetch(
    //       `https://api.airtable.com/v0/apphqgXRuPdVP5AME/numbers`,
    //       {
    //         method: "PATCH",
    //         headers: {
    //           Authorization: `Bearer patzFG0pvgLWYYzhr.08675b1674c96612fce2d011ca23e48476afe03a6c56360850db7c0815214759`,
    //           "Content-Type": "application/json",
    //         },
    //         body: JSON.stringify({ records: batch }),
    //       }
    //     );

    //     if (!response.ok) {
    //       const error = await response.json();
    //       console.error("Airtable update error:", error);
    //       throw new Error(
    //         `Failed to mark records as processing: ${JSON.stringify(error)}`
    //       );
    //     }
    //   })
    // );

    return true;
  } catch (error) {
    console.error("Error updating Airtable records:", error);
    throw error;
  }
};

export const saveNameAndNumbers = async (
  entries: { name: string; number: string }[]
): Promise<boolean> => {
  try {
    // Convert entries to Airtable format
    const records = entries.map((entry) => ({
      fields: {
        name: entry.name,
        number: entry.number,
      },
    }));

    // Process in batches of 10
    const batchSize = 10;
    const batches = [];

    for (let i = 0; i < records.length; i += batchSize) {
      batches.push(records.slice(i, i + batchSize));
    }

    // patzFG0pvgLWYYzhr.08675b1674c96612fce2d011ca23e48476afe03a6c56360850db7c0815214759
    // Process each batch
    await Promise.all(
      batches.map(async (batch) => {
        const response = await fetch(
          `https://api.airtable.com/v0/apphqgXRuPdVP5AME/name&numbers`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer patzFG0pvgLWYYzhr.08675b1674c96612fce2d011ca23e48476afe03a6c56360850db7c0815214759`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ records: batch }),
          }
        );

        if (!response.ok) {
          const error = await response.json();
          console.error("Airtable save error:", error);
          throw new Error(
            `Failed to save names and numbers: ${JSON.stringify(error)}`
          );
        }
      })
    );

    return true;
  } catch (error) {
    console.error("Error saving names and numbers to Airtable:", error);
    throw error;
  }
};
