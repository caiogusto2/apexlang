FROM nginx:1.27-alpine

RUN rm -f /etc/nginx/conf.d/default.conf
COPY default.conf /etc/nginx/conf.d/default.conf
COPY vaultwarden.conf /etc/nginx/conf.d/vaultwarden.conf
COPY html/ /usr/share/nginx/html/

EXPOSE 80 443
