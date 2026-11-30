# Moteur vocal Sara

La voix italienne `if_sara` est fournie par Kokoro-82M et identifiée comme féminine dans son catalogue. La qualité perçue doit être évaluée à l’écoute ; le classement officiel de cette voix est C, ce qui ne permet pas de promettre une qualité professionnelle.

- Modèle : [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), licence Apache-2.0.
- Modèle ONNX q8 et voix : [onnx-community/Kokoro-82M-v1.0-ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), licence Apache-2.0.
- Runtime : [Transformers.js](https://github.com/huggingface/transformers.js), version 3.7.2, licence Apache-2.0, et ses dépendances ONNX Runtime.
- Prononciation italienne : [ephone](https://github.com/sjmik/ephone-js), version 1.0.2, pack `roa`, voix `it`, dérivé d’eSpeak NG, licence GPL-3.0. Le code source complet est accessible au dépôt indiqué ; il est chargé sans modification via jsDelivr.

Les bibliothèques sont importées à la demande dans un Worker. Les poids et la voix sont téléchargés depuis Hugging Face, environ 100 Mo pour la première utilisation ; la mise en cache dépend du navigateur. Les textes sont convertis en phonèmes et en audio sur l’appareil, pas transmis à une API de synthèse. Le site n’utilise ni clé API ni abonnement vocal.

Les ressources distantes restent nécessaires au premier chargement. Elles ne sont pas embarquées dans `site-public`. La bibliothèque anglaise `phonemizer` testée initialement n’est pas utilisée : elle ne fournissait pas les données italiennes.

La génération est sérialisée pour éviter les appels simultanés au modèle. Un cache mémoire de 40 extraits réduit le délai lors des répétitions. L’arrêt invalide la lecture en attente ; une génération déjà engagée peut finir en arrière-plan mais ne démarre pas de lecture après l’arrêt. Les passages dépassant 509 tokens phonétiques sont refusés explicitement plutôt que tronqués.

Essai effectué : la phrase « Buongiorno! Sono felice di parlare italiano con te. Andiamo a prendere un caffè? » a été convertie en audio avec Sara dans le navigateur local. La qualité vocale, la latence sur iPad et la compatibilité Safari/Firefox restent à évaluer sur ces appareils.
