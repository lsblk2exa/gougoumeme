'use strict';
/* global importScripts, Chess */
// Réflexion de l'ordi hors de la page, pour que l'échiquier reste fluide.
importScripts('/chess.js' + location.search);
onmessage = ({ data }) => postMessage(Chess.think(data.fen, data.level, data.seen));
