// File: /api/webhook.js
const axios = require('axios');

module.exports = async (req, res) => {
  // =================================================================
  // PART 1: VERIFICATION (Handling the "GET" request from Meta)
  // Meta sends this only once to ensure you own the server URL.
  // =================================================================
  if (req.method === 'GET') {
    // Meta sends these query parameters
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    // Check if the mode is 'subscribe' and the token matches YOUR secret password
    if (mode && token === process.env.WEBHOOK_VERIFY_TOKEN) {
      console.log('WEBHOOK_VERIFIED');
      // Respond with the challenge token to confirm
      res.status(200).send(challenge);
    } else {
      // Respond with 'Forbidden' if tokens don't match
      res.status(403).end();
    }
  }

  // =================================================================
  // PART 2: RECEIVING MESSAGES (Handling the "POST" request from Meta)
  // Meta hits this endpoint whenever a user messages your bot.
  // =================================================================
  else if (req.method === 'POST') {
    // Log the entire incoming message for debugging in Vercel logs
    console.log('Incoming webhook payload:', JSON.stringify(req.body, null, 2));

    const body = req.body;

    // Check if this is a WhatsApp message event
    if (body.object) {
      if (
        body.entry &&
        body.entry[0].changes &&
        body.entry[0].changes[0].value.messages &&
        body.entry[0].changes[0].value.messages[0]
      ) {
        // Extract necessary details from the message payload
        const phone_number_id = body.entry[0].changes[0].value.metadata.phone_number_id;
        const from = body.entry[0].changes[0].value.messages[0].from; // sender's WhatsApp number
        const msg_body = body.entry[0].changes[0].value.messages[0].text.body; // the text they sent

        console.log(`Message received from ${from}: ${msg_body}`);

        // === SEND A REPLY ===
        // We use 'await' because serverless functions can freeze immediately after res.send()
        try {
          await axios({
            method: 'POST',
            url: `https://graph.facebook.com/v21.0/${process.env.PHONE_NUMBER_ID}/messages`,
            headers: {
              Authorization: `Bearer ${process.env.GRAPH_API_TOKEN}`,
              'Content-Type': 'application/json',
            },
            data: {
              messaging_product: 'whatsapp',
              to: from,
              text: { body: `Beep boop! I am a serverless bot. You said: "${msg_body}"` },
            },
          });
          console.log('Reply sent successfully!');
        } catch (error) {
          console.error('Error sending reply:', error.response ? error.response.data : error.message);
        }
      }
      // Vercel needs a 200 OK response quickly to know the function ran successfully
      res.status(200).send('EVENT_RECEIVED');
    } else {
      // Bad request type
      res.status(404).end();
    }
  }
  // Handle any other HTTP methods not allowed
  else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
};