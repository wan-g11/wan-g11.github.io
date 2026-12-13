#include <iostream>
using namespace std;

struct node
{
    long long key,val;
    int h;
    node *left,*right;
    node()
    {
        this->left=NULL;
        this->right=NULL;
        this->h=1;
    }
};

int height(node*head)
{
    if(head==NULL) return 0;
    return head->h;
}

void update(node*head)
{
    int l=height(head->left);
    int r=height(head->right);
    head->h=(l>r ? l : r)+1;
}

int bf(node*head)
{
    return height(head->left)-height(head->right);
}

node* rrotate(node*head)
{
    node*p=head->left;
    head->left=p->right;
    p->right=head;

    update(head);
    update(p);

    return p;
}

node* lrotate(node*head)
{
    node*p=head->right;
    head->right=p->left;
    p->left=head;
    
    update(head);
    update(p);

    return p;
}
//左<根<右+平衡
node* balance(node*head)
{
    update(head);
    if(bf(head)>1)
    {
        if(bf(head->left)<0)
        {
            head->left=lrotate(head->left);
        }
        return rrotate(head);//防根节点变
    }
    if(bf(head)<-1)
    {
        if(bf(head->right)>0)
        {
            head->right=rrotate(head->right);
        }
        return lrotate(head);
    }
    return head;
}

node* insert(node*head,long long k,long long x)
{
    if(head==NULL)
    {
        node*p=new node;
        p->key=k;
        p->val=x;
        return p;
    }
    if(k<head->key)
    {
        head->left=insert(head->left,k,x);
    }
    else if(k>head->key)
    {
        head->right=insert(head->right,k,x);
    }
    return balance(head);
}

node* erase(node*head,long long k)
{
    if(head==NULL) return NULL;
    if(k<head->key)
    {
        head->left=erase(head->left,k);
    }
    else if(k>head->key)
    {
        head->right=erase(head->right,k);
    }
    else
    {
        // 没有左孩子
        if (head->left == NULL)
        {
            node* p = head->right;
            delete head;
            return p;
        }
        // 没有右孩子
        else if (head->right == NULL)
        {
            node* p = head->left;
            delete head;
            return p;
        }
        // 两个孩子都有
        else
        {
            // 找右子树最小的节点
            node* p = head->right;

            while (p->left != NULL)
            {
                p = p->left;
            }

            // 用中序后继替换当前节点
            head->key = p->key;
            head->val = p->val;

            // 删除原来的后继节点
            head->right = erase(head->right, p->key);
        }
    }
    return balance(head);
}

void clear(node*head)
{
    if(head==NULL) return;
    clear(head->left);
    clear(head->right);
    delete head;
}

int main()
{
    ios::sync_with_stdio(false);
    cin.tie(NULL);

    int n;
    while(cin>>n)
    {
        node *head=NULL;
        while(n--)
        {
            int op;cin>>op;
            long long x,k;
            if(op==1)
            {
                cin>>x>>k;
                head=insert(head,k,x);
                continue;
            }

            node*p=head;
            
            if(op==2)
            {
                while(p!=NULL && p->right!=NULL) p=p->right;
            }
            else if(op==3)
            {
                while(p!=NULL && p->left!=NULL) p=p->left;
            }
            else
            {
                cin>>k;
                while(p!=NULL && p->key!=k)
                {
                    if(k<p->key) p=p->left;
                    else p=p->right;
                }
            }
            if(p==NULL) cout<<0<<'\n';
            else
            {
                cout<<p->val<<'\n';
                head=erase(head,p->key);
            }
        }
        clear(head);
    }
    return 0;
}
