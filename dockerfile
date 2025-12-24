FROM node:18

WORKDIR /usr/src/bikeService

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 8080

# Start the service
# for prod
# CMD ["node", "index.js","dev"]
# for dev
CMD ["npm", "run", "dev"]
