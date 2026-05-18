import FeedParser from 'rss-parser';
import PlayerModel from "./playerModel.mjs";
import { getICastWeatherdata } from "./iCastApi.mjs";
import {cusLogger} from '../cusLogger.mjs';
import fetchFn from "node-fetch";

export async function readRss(req) {
    const rssUrl = req && req.body ? req.body.rssUrl : '';
    if (!rssUrl) return [];

    const rssData = [];
    const parser = new FeedParser();

    try {
        // fetch the feed bytes with a friendly User-Agent and a 10s timeout
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const res = await fetchFn(rssUrl, {
            headers: { 'User-Agent': 'iCastPlatform/1.0 (+https://icast.example)' },
            signal: controller.signal,
        });
        clearTimeout(timeout);

        if (!res || !res.ok) {
            cusLogger.error(`readRss fetch failed ${rssUrl} status:${res ? res.status : 'no-res'}`);
            return [];
        }

        const content = await res.text();

        // First: try parsing the fetched XML/HTML string
        let feed = null;
        try {
            feed = await parser.parseString(content);
        } catch (e) {
            cusLogger.debug(`parser.parseString failed: ${e}`);
        }

        // If parseString produced items, use them
        if (feed && Array.isArray(feed.items) && feed.items.length) {
            feed.items.forEach(entry => {
                const title = entry.title || '';
                const link = entry.link || entry.enclosure?.url || '';
                const published = entry.pubDate || entry.isoDate || entry.published || entry.updated || '';
                let content_text = '';
                if (entry.content) content_text = entry.content;
                else if (entry['content:encoded']) content_text = entry['content:encoded'];
                else content_text = entry.summary || entry.description || '';

                rssData.push({ title, link, published, content: content_text });
            });
            return rssData;
        }

        // Fallback: try parser.parseURL (some feeds require headers/redirect handling by rss-parser)
        try {
            const feed2 = await parser.parseURL(rssUrl);
            if (feed2 && Array.isArray(feed2.items) && feed2.items.length) {
                feed2.items.forEach(entry => {
                    const title = entry.title || '';
                    const link = entry.link || entry.enclosure?.url || '';
                    const published = entry.pubDate || entry.isoDate || entry.published || entry.updated || '';
                    let content_text = '';
                    if (entry.content) content_text = entry.content;
                    else if (entry['content:encoded']) content_text = entry['content:encoded'];
                    else content_text = entry.summary || entry.description || '';

                    rssData.push({ title, link, published, content: content_text });
                });
                return rssData;
            }
        } catch (e) {
            cusLogger.debug(`parser.parseURL fallback failed: ${e}`);
        }

        // Final fallback: simple XML string parsing to extract <item> blocks
        try {
            const itemRegex = /<item[\s\S]*?<\/item>/gi;
            const titleRegex = /<title>([\s\S]*?)<\/title>/i;
            const descRegex = /<description>([\s\S]*?)<\/description>/i;
            const linkRegex = /<link>([\s\S]*?)<\/link>/i;
            const items = content.match(itemRegex) || [];
            items.forEach(it => {
                const t = (it.match(titleRegex) || [])[1] || '';
                const d = (it.match(descRegex) || [])[1] || '';
                const l = (it.match(linkRegex) || [])[1] || '';
                rssData.push({ title: t, link: l, published: '', content: d });
            });
            return rssData;
        } catch (e) {
            cusLogger.debug(`XML fallback failed for ${rssUrl}: ${e}`);
        }

        // No usable entries found — return empty array
        return [];
    } catch (err) {
        cusLogger.error(`readRss request failed for ${rssUrl}: ${err}`);
        return [];
    }
}

export async function weatherData(req) {
    let weatherData = {};
    let thisPlayer =  new PlayerModel();
    await thisPlayer.bindData();
    // cusLogger.info("weatherdata postData: ", req.body)
    const payload = {weatherApi : req.body.weatherApi}
    weatherData = await getICastWeatherdata(thisPlayer, payload);

    return weatherData;
}

